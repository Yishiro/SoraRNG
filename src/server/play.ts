// Actions du jeu partagées par le site et le bot Discord : aucune dépendance
// à la connexion du site (next-auth), pour que le bot exécute exactement les
// mêmes transactions (verrou du joueur, clé d'idempotence, journal d'audit).
import { liveCatalog } from '../game/catalog';
import { eventCatalog, standardCards } from '../game/event-cards';
import type { Pool, PoolClient } from 'pg';
import { randomInt, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { claimBonus, assertWallet } from '../game/finance';
import { pool } from './postgres';
export { pool } from './postgres';
export { ensurePlayer } from './players';
import { PlayerSuspended, staffRole } from './permissions';
import { economy } from '../game/config';
import { addBoost, boosts, summonOdds } from '../game/boosts';
import { showcaseLimit } from '../game/showcase';
import { playerMissions } from './missions';
import { playerQuests } from './quests';
import { pruneQuestClaims } from '../game/quests';
import {
  themedBoosters,
  themedOdds,
  themedStatus,
} from '../game/themed-boosters';
import { claimStreak, parisDay } from '../game/streak';
import { openAdventGift } from '../game/advent';
import { openingEffects } from '../game/active-effects';
import {
  addPotions,
  consumeElixirs,
  drinkPotion,
  elixirOdds,
  elixirKinds,
  rollPotions,
} from '../game/potions';
import {
  boughtToday,
  playerMarketOffers,
  reservedOffer,
} from '../game/black-market';
import {
  awakeningFragments,
  isShopItem,
  marketItemPrice,
  shopItems,
  shopState,
} from '../game/shop-items';
import {
  addCopies,
  newCopy,
  recycledFragments,
  standardDraws,
  applyShopItem,
} from './shop-items';
import { codexRewardStatus } from '../game/codex-rewards';
import { claimAllRewards, grantCodex, grantMission } from './claim-rewards';
import {
  communityAction,
  communityKinds,
  recordGuildContribution,
} from './community';
import {
  awakeningFodder,
  awakeningNeed,
  levelCap,
  recyclable,
  recycleBatchLimit,
  suggestedRecycling,
  upgradeCost,
} from '../game/workshop';
import {
  fusion,
  fusionCost,
  fusionFodder,
  fusionRank,
  statKeys,
  unspentPoints,
  type StatKey,
} from '../game/stats';
import { walletAuditContext } from './wallet-audit';
import { draw, requireFunds, type Card, type Player } from '../game/core';

export async function catalog(db: Pool | PoolClient = pool): Promise<Card[]> {
  const base = liveCatalog(
    (await db.query('SELECT cards FROM "Catalogue" WHERE id=$1', ['standard']))
      .rows[0]?.cards ?? [],
  );
  // Les cartes d'hiver ne s'ajoutent qu'une fois le catalogue de base importé.
  const winter = themedBoosters.find((b) => b.id === 'hiver-2026')!;
  return base.length
    ? [...base, ...eventCatalog(winter.rates, winter.holoRate)]
    : base;
}
export async function snapshot(id: string) {
  const player = (
    await pool.query('SELECT id,name,state FROM "Player" WHERE id=$1', [id])
  ).rows[0];
  const history = (
    await pool.query(
      'SELECT kind,delta,result,"createdAt" FROM (SELECT kind,delta::bigint,result,"createdAt",id FROM "Operation" WHERE "playerId"=$1 UNION ALL SELECT kind,delta,result,"createdAt",id FROM "EconomyOperation" WHERE "playerId"=$1) logs ORDER BY "createdAt" DESC,id DESC LIMIT 30',
      [id],
    )
  ).rows;
  return {
    ...player,
    staffRole: staffRole(id),
    cards: await catalog(),
    history: history.map((row) => ({ ...row, delta: Number(row.delta) })),
    missions: player ? await playerMissions(pool, id, player.state) : [],
    quests: player
      ? await playerQuests(pool, id, player.state, await catalog())
      : [],
  };
}
export async function mutate(
  id: string,
  key: string,
  kind: string,
  payload: Record<string, unknown>,
) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const row = (
      await db.query('SELECT state FROM "Player" WHERE id=$1 FOR UPDATE', [id])
    ).rows[0];
    if (!row) throw new Error('Profil introuvable');
    const old = (
      await db.query(
        'SELECT kind,result,request FROM "Operation" WHERE "playerId"=$1 AND key=$2',
        [id, key],
      )
    ).rows[0];
    if (old) {
      if (old.kind !== kind || !isDeepStrictEqual(old.request, payload))
        throw new Error('Clé déjà utilisée pour une autre requête');
      await db.query('COMMIT');
      return old.result;
    }
    const p: Player = row.state;
    await walletAuditContext(db, {
      source: 'site',
      kind,
      actor: id,
      reference: key,
    });
    if (p.moderation?.suspended) throw new PlayerSuspended();
    const before = p.munny;
    const resourceBefore = {
      munny: p.munny,
      tickets: p.tickets,
      fragments: p.fragments,
    };
    const cards = await catalog(db);
    let result: unknown = { success: true };
    const now = Date.now();
    if (kind === 'daily') {
      result = claimBonus(p, 'daily', now);
    } else if (kind === 'claim-all') {
      result = await claimAllRewards(db, id, p, cards, now);
    } else if (kind === 'summon') {
      const standard = standardCards(cards);
      if (standard.length !== 150)
        throw new Error(
          'Le catalogue officiel de 150 cartes doit être importé',
        );
      const mode = payload.mode;
      if (
        !['single', 'multi', 'ticket', 'themed', 'themed-multi'].includes(
          String(mode),
        )
      )
        throw new Error('Mode invalide');
      const themed =
        mode === 'themed' || mode === 'themed-multi'
          ? themedBoosters.find((b) => b.id === payload.booster)
          : undefined;
      if ((mode === 'themed' || mode === 'themed-multi') && !themed)
        throw new Error('Booster à thème inconnu');
      if (themed && !themedStatus(themed, now).active)
        throw new Error('Ce booster à thème n’est pas en vente actuellement.');
      const boosters = mode === 'multi' || mode === 'themed-multi' ? 10 : 1;
      const count = boosters * economy.cardsPerBooster;
      if (mode === 'ticket') {
        if (p.tickets < 1) throw new Error('Ticket insuffisant');
        p.tickets--;
      } else requireFunds(p, boosters * (themed?.cost ?? economy.summon));
      // Effets actifs au moment de l'ouverture, avant qu'ils ne soient
      // consommés : affichés sur l'écran de révélation.
      const names = new Map(cards.map((c) => [c.id, c.name]));
      const effects = openingEffects(
        p,
        now,
        Boolean(themed),
        (id) => names.get(id) ?? id,
      ).map((e) => e.label);
      const odds = themed ? themedOdds(themed, p, now) : summonOdds(p, now);
      const elixirUses = consumeElixirs(p, boosters);
      const applied = elixirKinds.filter((kind) => elixirUses[kind]);
      const elixir = applied[0];
      const boostedBoosters = Math.max(0, ...Object.values(elixirUses));
      const boosterOdds = Array.from({ length: boostedBoosters }, (_, index) =>
        elixirOdds(
          odds,
          applied.filter((kind) => index < (elixirUses[kind] ?? 0)),
        ),
      );
      const firstOdds = boosterOdds[0] ?? odds;
      // Booster standard : les 150 cartes de base seulement (taux inchangés).
      const pool = themed?.cardIds
        ? cards.filter((c) => themed.cardIds!.includes(c.id))
        : standard;
      const { copies, researchReward } = themed
        ? {
            copies: Array.from({ length: count }, (_, index) => {
              const rolled = draw(
                pool,
                undefined,
                boosterOdds[Math.floor(index / economy.cardsPerBooster)] ??
                  odds,
              );
              return newCopy(rolled.cardId, rolled.holo);
            }),
            researchReward: undefined,
          }
        : standardDraws(
            p,
            pool,
            count,
            odds,
            economy.cardsPerBooster,
            boosterOdds,
          );
      if (!themed)
        shopState(p).lastStandard = copies
          .slice(-economy.cardsPerBooster)
          .map((copy) => copy.id);
      addCopies(p, researchReward ? [...copies, researchReward] : copies);
      // Potion bonus : 5 % de chance par booster, en plus des 5 cartes.
      const potions = rollPotions(boosters, randomInt);
      addPotions(p, potions);
      p.summons += count;
      await recordGuildContribution(db, id, boosters, now);
      const version = (
        await db.query('SELECT version FROM "Catalogue" WHERE id=$1', [
          'standard',
        ])
      ).rows[0].version;
      result = {
        copies,
        boosterCount: boosters,
        cardsPerBooster: economy.cardsPerBooster,
        rateVersion: [
          themed?.id ?? 'standard-v2',
          ...applied,
          ...odds.actives.map((b) => b.kind),
        ].join('-'),
        potions,
        ...(effects.length ? { effects } : {}),
        ...(researchReward ? { researchReward } : {}),
        ...(themed ? { booster: themed.id } : {}),
        catalogueVersion: version,
        rates: firstOdds.rates,
        holoRate: firstOdds.holoRate,
        ...(elixir
          ? {
              elixir,
              elixirs: applied,
              elixirUses,
              boostedBoosters,
              ...(boosters > boostedBoosters
                ? {
                    remainingOdds: {
                      rates: odds.rates,
                      holoRate: odds.holoRate,
                    },
                  }
                : {}),
            }
          : {}),
        ...(odds.active ? { boost: odds.active } : {}),
      };
    } else if (kind === 'shop') {
      if (payload.item === 'ticket') {
        requireFunds(p, economy.summon);
        p.tickets++;
      } else if (payload.item === 'fragments') {
        requireFunds(p, economy.fragmentPackCost);
        p.fragments += economy.fragmentPack;
      } else if (
        payload.item === 'boost-rare' ||
        payload.item === 'boost-holo'
      ) {
        // Cumulable avec l'autre boost et les élixirs ; racheter un boost
        // actif prolonge sa durée de 30 minutes.
        const boostKind = payload.item === 'boost-rare' ? 'rare' : 'holo';
        requireFunds(p, boosts[boostKind].cost);
        addBoost(p, boostKind, now);
      } else if (isShopItem(payload.item)) {
        const item = payload.item;
        const items = shopState(p);
        const { inventory } = items;
        const owned =
          item === 'cadre-vitrine'
            ? items.frames
            : item === 'dos-booster'
              ? items.backs
              : undefined;
        if (owned?.length === 3)
          throw new Error('Vous avez déjà tous les thèmes.');
        if ((inventory[item] ?? 0) >= 99)
          throw new Error('Inventaire plein pour cet objet.');
        requireFunds(p, shopItems[item].price);
        inventory[item] = (inventory[item] ?? 0) + 1;
      } else throw new Error('Article inconnu');
    } else if (kind === 'shop-item') {
      await applyShopItem(db, id, p, cards, payload, now);
    } else if (kind === 'showcase') {
      const selection = payload.copies;
      if (
        !Array.isArray(selection) ||
        selection.length > showcaseLimit ||
        new Set(selection).size !== selection.length ||
        selection.some(
          (id) =>
            typeof id !== 'string' || !p.copies.some((copy) => copy.id === id),
        )
      ) {
        throw new Error(
          'Sélectionnez jusqu’à cinq exemplaires de votre collection.',
        );
      }
      p.showcase = selection;
    } else if (kind === 'mission') {
      const mission = (await playerMissions(db, id, p, new Date(now))).find(
        (m) => m.id === payload.mission || m.claimKey === payload.mission,
      );
      if (!mission?.claimable) throw new Error('Mission non disponible');
      grantMission(p, mission);
      result = {
        success: true,
        missionId: mission.id,
        claimKey: mission.claimKey,
      };
    } else if (kind === 'wishlist') {
      if (
        typeof payload.cardId !== 'string' ||
        typeof payload.wanted !== 'boolean' ||
        !(await catalog(db)).some((card) => card.id === payload.cardId)
      )
        throw new Error('Carte ou préférence invalide');
      const wanted = new Set(p.wishlist ?? []);
      if (payload.wanted) wanted.add(payload.cardId);
      else wanted.delete(payload.cardId);
      p.wishlist = [...wanted];
    } else if (kind === 'quest') {
      const cycle = payload.cycle;
      if (cycle !== 'daily' && cycle !== 'weekly')
        throw new Error('Quête invalide');
      const quest = (await playerQuests(db, id, p, cards, new Date(now))).find(
        (q) => q.id === payload.quest && q.cycle === cycle,
      );
      if (!quest?.claimable) throw new Error('Quête non disponible');
      p.claimed = [
        ...pruneQuestClaims(p.claimed, new Date(now)),
        quest.claimKey,
      ];
      p.munny += quest.munny;
      result = { success: true, questId: quest.id, munny: quest.munny };
    } else if (kind === 'fuse') {
      const target = p.copies.find((c) => c.id === payload.copyId);
      const fodder = p.copies.find((c) => c.id === payload.duplicateId);
      if (!target || !fodder) throw new Error('Exemplaire introuvable');
      if (fusionRank(target) >= fusion.maxRank)
        throw new Error('Fusion maximale atteinte');
      if (!fusionFodder(fodder, target, p.showcase ?? []))
        throw new Error(
          'Le doublon doit être un exemplaire standard du même modèle, ni verrouillé, ni favori, ni en vitrine.',
        );
      requireFunds(p, fusionCost(target));
      p.copies = p.copies.filter((c) => c.id !== fodder.id);
      if (p.showcase) p.showcase = p.showcase.filter((c) => c !== fodder.id);
      target.fusion = fusionRank(target) + 1;
      result = { success: true, copyId: target.id, fusion: target.fusion };
    } else if (kind === 'allocate') {
      const target = p.copies.find((c) => c.id === payload.copyId);
      const stat = payload.stat;
      if (!target) throw new Error('Exemplaire introuvable');
      if (!statKeys.includes(stat as StatKey))
        throw new Error('Statistique invalide');
      if (unspentPoints(target) < 1) throw new Error('Aucun point à répartir');
      target.bonus = {
        ...target.bonus,
        [stat as StatKey]: (target.bonus?.[stat as StatKey] ?? 0) + 1,
      };
      result = { success: true, copyId: target.id, stat };
    } else if (kind === 'recycle-all') {
      const { currency, expectedCount, expectedGain } = payload;
      if (currency !== 'fragments' && currency !== 'munny')
        throw new Error('Choisissez une récompense de recyclage.');
      const copies = suggestedRecycling(p);
      if (!copies.length || copies.length !== expectedCount)
        throw new Error(
          'Les doublons ont changé. Actualisez la collection avant de confirmer.',
        );
      const gain =
        currency === 'fragments'
          ? recycledFragments(p, copies, economy.recycleFragments)
          : copies.length * economy.recycleMunny;
      if (expectedGain !== gain)
        throw new Error(
          'La récompense a changé. Actualisez la collection avant de confirmer.',
        );
      const chosen = new Set(copies.map((copy) => copy.id));
      p.copies = p.copies.filter((copy) => !chosen.has(copy.id));
      p[currency] += gain;
      result = { success: true, recycled: copies.length, currency, gain };
    } else if (kind === 'recycle-many') {
      const ids = payload.copyIds;
      if (
        !Array.isArray(ids) ||
        !ids.length ||
        ids.length > recycleBatchLimit ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => typeof id !== 'string')
      )
        throw new Error('Sélection de recyclage invalide');
      const chosen = new Set(ids as string[]);
      const copies = p.copies.filter((c) => chosen.has(c.id));
      if (copies.length !== chosen.size)
        throw new Error('Un exemplaire sélectionné est introuvable');
      if (copies.some((c) => !recyclable(c, p)))
        throw new Error(
          'La sélection contient un exemplaire verrouillé, favori ou en vitrine.',
        );
      const fragments = recycledFragments(p, copies, economy.recycleFragments);
      p.copies = p.copies.filter((c) => !chosen.has(c.id));
      p.fragments += fragments;
      result = {
        success: true,
        recycled: copies.length,
        fragments,
      };
    } else if (kind === 'streak') {
      result = { success: true, ...claimStreak(p, now) };
    } else if (kind === 'potion') {
      result = { success: true, ...drinkPotion(p, payload.kind, now) };
    } else if (kind === 'market') {
      const day = parisDay(now);
      const reservation = reservedOffer(p, now);
      const offer =
        payload.slot === 7 && reservation
          ? reservation.offer
          : playerMarketOffers(day, cards, id, p).find(
              (o) => o.slot === payload.slot,
            );
      if (!offer || payload.day !== day)
        throw new Error(
          'Cette offre n’est plus en vente : le marché a changé.',
        );
      const bought = boughtToday(p.market, day);
      const reservedPurchase = payload.slot === 7;
      const fromToday = !reservedPurchase || reservation?.day === day;
      if (fromToday && bought.has(offer.slot))
        throw new Error('Offre déjà achetée aujourd’hui.');
      requireFunds(p, marketItemPrice(offer, p.items));
      if (p.items?.discount) delete p.items.discount;
      if (
        p.items?.reservation &&
        (reservedPurchase ||
          (p.items.reservation.day === day &&
            p.items.reservation.offer.slot === offer.slot))
      )
        delete p.items.reservation;
      if (offer.type === 'card') {
        addCopies(p, [newCopy(offer.cardId, offer.holo)]);
      } else if (offer.type === 'fragments') p.fragments += offer.amount;
      else addPotions(p, [offer.kind]);
      if (fromToday) p.market = { day, bought: [...bought, offer.slot] };
      result = { success: true, offer };
    } else if (kind === 'advent') {
      result = {
        success: true,
        ...openAdventGift(p, payload.gift, now, undefined, {
          unlimited: staffRole(id) === 'admin',
        }),
      };
    } else if (kind === 'codex-reward') {
      const milestone = codexRewardStatus(p).find(
        (m) => m.id === payload.milestone,
      );
      if (!milestone?.claimable) throw new Error('Palier non disponible');
      grantCodex(p, milestone);
      result = {
        success: true,
        milestone: milestone.id,
        munny: milestone.munny,
      };
    } else if ((communityKinds as readonly string[]).includes(kind)) {
      result = await communityAction(db, id, p, kind, payload, cards, now);
    } else if (kind === 'settings') {
      if (
        Object.keys(payload).length !== 1 ||
        (typeof payload.reducedMotion !== 'boolean' &&
          typeof payload.auctionNotifications !== 'boolean')
      )
        throw new Error('Préférence invalide');
      if (typeof payload.reducedMotion === 'boolean')
        p.reducedMotion = payload.reducedMotion;
      else p.auctionNotifications = payload.auctionNotifications as boolean;
    } else {
      const copy = p.copies.find((c) => c.id === payload.copyId);
      if (!copy) throw new Error('Exemplaire introuvable');
      if (kind === 'lock') copy.locked = !copy.locked;
      else if (kind === 'favorite') copy.favorite = !copy.favorite;
      else {
        // Le verrou protège l'exemplaire lui-même : il empêche sa destruction,
        // pas son amélioration.
        if (kind === 'recycle') {
          if (!recyclable(copy, p))
            throw new Error(
              'Exemplaire protégé : retirez le verrou, le favori ou la vitrine.',
            );
          p.fragments += recycledFragments(p, [copy], economy.recycleFragments);
          p.copies = p.copies.filter((c) => c.id !== copy.id);
        } else if (kind === 'upgrade') {
          const card = cards.find((c) => c.id === copy.cardId);
          const levels = payload.levels ?? 1;
          if (!Number.isInteger(levels) || (levels as number) < 1)
            throw new Error('Nombre de niveaux invalide');
          if (!card || copy.level + (levels as number) > levelCap(card))
            throw new Error('Niveau maximum atteint');
          const cost = upgradeCost(copy.level, levels as number);
          if (p.fragments < cost.fragments)
            throw new Error('Fragments insuffisants');
          requireFunds(p, cost.munny);
          p.fragments -= cost.fragments;
          copy.level += levels as number;
          result = { success: true, copyId: copy.id, level: copy.level };
        } else if (kind === 'awaken') {
          if (copy.awakening >= 5) throw new Error('Éveil maximum atteint');
          const { needed, munny, fragments } = awakeningNeed(copy);
          if (payload.alternative === true) {
            const cost = awakeningFragments(fragments, p.items);
            if (p.fragments < cost) throw new Error('Fragments insuffisants');
            p.fragments -= cost;
            if (p.items?.catalyst) delete p.items.catalyst;
          } else {
            const duplicates = p.copies
              .filter((c) => awakeningFodder(c, copy, p.showcase ?? []))
              .slice(0, needed);
            if (duplicates.length !== needed)
              throw new Error('Doublons standards disponibles insuffisants');
            const used = new Set(duplicates.map((d) => d.id));
            p.copies = p.copies.filter((c) => !used.has(c.id));
            if (p.showcase)
              p.showcase = p.showcase.filter((id) => !used.has(id));
          }
          requireFunds(p, munny);
          copy.awakening++;
        } else throw new Error('Action inconnue');
      }
    }
    assertWallet(p);
    result = {
      ...(result as Record<string, unknown>),
      resources: {
        before: resourceBefore,
        after: { munny: p.munny, tickets: p.tickets, fragments: p.fragments },
      },
    };
    await db.query('UPDATE "Player" SET state=$2 WHERE id=$1', [
      id,
      JSON.stringify(p),
    ]);
    await db.query(
      'INSERT INTO "Operation" (id,"playerId",key,kind,delta,result,request) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [
        randomUUID(),
        id,
        key,
        kind,
        p.munny - before,
        JSON.stringify(result),
        JSON.stringify(payload),
      ],
    );
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
