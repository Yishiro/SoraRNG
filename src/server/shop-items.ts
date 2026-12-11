import { randomInt, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import {
  boughtToday,
  marketOffers,
  playerMarketOffers,
  reservedOffer,
} from '../game/black-market';
import { draw, type Card, type Copy, type Player } from '../game/core';
import { discoveryIds } from '../game/collection';
import { standardCards } from '../game/event-cards';
import { missionPeriods } from '../game/missions';
import {
  isShopItem,
  isShopTheme,
  recycleBonusFragments,
  recycleBonusUses,
  shopState,
} from '../game/shop-items';
import { parisDay, previousDay } from '../game/streak';
import { recyclable } from '../game/workshop';
import { showcaseCopies } from '../game/showcase';
import { worlds } from '../game/worlds';
import { playerMissions } from './missions';

export function newCopy(cardId: string, holo = false): Copy {
  return {
    id: randomUUID(),
    cardId,
    holo,
    level: 1,
    awakening: 0,
    locked: false,
    favorite: false,
  };
}

export function addCopies(player: Player, copies: Copy[]) {
  player.copies.push(...copies);
  player.discoveries = [...discoveryIds(player)];
  player.holoDiscoveries = [
    ...new Set([
      ...(player.holoDiscoveries ?? []),
      ...copies.filter((copy) => copy.holo).map((copy) => copy.cardId),
    ]),
  ];
}

export function standardDraws(
  player: Player,
  cards: Card[],
  count: number,
  odds: Parameters<typeof draw>[2],
  packSize: number,
  boosterOdds: NonNullable<Parameters<typeof draw>[2]>[] = [],
) {
  const items = player.items;
  const copies: Copy[] = [];
  const known = discoveryIds(player);
  const rolls = Array.from({ length: count }, (_, index) =>
    draw(cards, undefined, boosterOdds[Math.floor(index / packSize)] ?? odds),
  );
  const byId = new Map(cards.map((card) => [card.id, card]));
  const firstPack = rolls.slice(0, packSize);
  const unseenRarities = items?.compass
    ? new Set(
        cards.filter((card) => !known.has(card.id)).map((card) => card.rarity),
      )
    : undefined;
  const compassSlot = firstPack.findIndex((roll) =>
    unseenRarities?.has(byId.get(roll.cardId)!.rarity),
  );
  const world = worlds.find((entry) => entry.name === items?.world);
  const worldIds = new Set<string>(world?.cards);
  const originRarities = new Set(
    cards.filter((card) => worldIds.has(card.id)).map((card) => card.rarity),
  );
  const originSlot = firstPack.findIndex(
    (roll, index) =>
      index !== compassSlot &&
      originRarities.has(byId.get(roll.cardId)!.rarity),
  );
  for (const [index, rolled] of rolls.entries()) {
    const adjusted =
      (items?.unique && index < packSize) ||
      index === compassSlot ||
      index === originSlot;
    if (!adjusted) {
      copies.push(newCopy(rolled.cardId, rolled.holo));
      continue;
    }
    const rarity = byId.get(rolled.cardId)!.rarity;
    let candidates = cards.filter((card) => card.rarity === rarity);
    if (items?.unique && index < packSize) {
      const distinct = candidates.filter(
        (card) => !copies.some((copy) => copy.cardId === card.id),
      );
      if (distinct.length) candidates = distinct;
    }
    if (index === compassSlot) {
      const undiscovered = candidates.filter((card) => !known.has(card.id));
      if (undiscovered.length) candidates = undiscovered;
    }
    if (items?.world && index === originSlot) {
      const matching = candidates.filter((card) => worldIds.has(card.id));
      if (matching.length) {
        candidates = matching;
        delete items.world;
      }
    }
    const cardId = candidates[randomInt(candidates.length)].id;
    copies.push(newCopy(cardId, rolled.holo));
  }
  let researchReward: Copy | undefined;
  if (items) {
    if (
      items.mirror &&
      copies.slice(0, packSize).some((copy) => copy.cardId === items.mirror)
    )
      player.fragments += 30;
    delete items.mirror;
    delete items.compass;
    delete items.unique;
    if (items.research) {
      items.research.remaining -= count / packSize;
      if (
        items.research.remaining <= 0 ||
        copies.some((copy) => copy.cardId === items.research?.cardId)
      ) {
        if (
          !copies.some((copy) => copy.cardId === items.research?.cardId) &&
          !known.has(items.research.cardId)
        )
          researchReward = newCopy(items.research.cardId);
        delete items.research;
      }
    }
    if (items.mission)
      items.mission.progress = Math.min(
        items.mission.target,
        items.mission.progress + count / packSize,
      );
  }
  return { copies, researchReward };
}

export function recycledFragments(
  player: Player,
  copies: Copy[],
  base: number,
) {
  const items = player.items;
  const uses = recycleBonusUses(player, copies);
  if (items?.recycle) items.recycle -= uses;
  return copies.length * base + uses * recycleBonusFragments;
}

function eligibleRareDuplicate(player: Player, copy: Copy, cards: Card[]) {
  return (
    recyclable(copy, player) &&
    !copy.holo &&
    copy.level === 1 &&
    copy.awakening === 0 &&
    !copy.fusion &&
    !copy.signature &&
    cards.some((card) => card.id === copy.cardId && card.rarity === 'Rare') &&
    player.copies.some(
      (other) => other.id !== copy.id && other.cardId === copy.cardId,
    )
  );
}

function limitedText(value: unknown, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit)
    throw new Error(`Utilisez entre 1 et ${limit} caractères.`);
  return value.trim();
}

export async function applyShopItem(
  db: PoolClient,
  id: string,
  player: Player,
  cards: Card[],
  payload: Record<string, unknown>,
  now: number,
) {
  const items = shopState(player);
  const standard = standardCards(cards);
  const copy = player.copies.find((entry) => entry.id === payload.target);
  const card = standard.find((entry) => entry.id === payload.target);
  const day = parisDay(now);
  if (payload.action === 'claim-moogle') {
    if (!items.mission || items.mission.progress < items.mission.target)
      throw new Error('Mission bonus incomplète.');
    player.munny += items.mission.reward;
    delete items.mission;
    return;
  }
  if (payload.action === 'finish-exchange') {
    const exchange = items.exchange;
    const offered = player.copies.find(
      (entry) => entry.id === exchange?.copyId,
    );
    if (
      !offered ||
      !card ||
      !exchange?.choices.includes(card.id) ||
      !eligibleRareDuplicate(player, offered, standard)
    )
      throw new Error('Carte ou doublon indisponible.');
    if (player.fragments < 10) throw new Error('Fragments insuffisants.');
    player.fragments -= 10;
    player.copies = player.copies.filter((entry) => entry.id !== offered.id);
    addCopies(player, [newCopy(card.id)]);
    delete items.exchange;
    return;
  }
  if (payload.action === 'cancel-exchange') {
    if (!items.exchange) throw new Error('Aucun troc en cours.');
    delete items.exchange;
    return;
  }
  const item = payload.item;
  if (!isShopItem(item)) throw new Error('Objet indisponible.');
  const theme = payload.theme;
  const ownedTheme =
    isShopTheme(theme) &&
    ((item === 'cadre-vitrine' && items.frames?.includes(theme)) ||
      (item === 'dos-booster' && items.backs?.includes(theme)));
  if (!ownedTheme && !items.inventory[item])
    throw new Error('Objet indisponible.');

  switch (item) {
    case 'charme-provenance': {
      const selectedWorld = worlds.find(
        (entry) => entry.name === payload.target,
      );
      if (
        items.world ||
        !selectedWorld ||
        !selectedWorld.cards.some((cardId) =>
          standard.some((entry) => entry.id === cardId),
        )
      )
        throw new Error('Monde indisponible ou charme déjà actif.');
      items.world = selectedWorld.name;
      break;
    }
    case 'boussole-codex':
      if (items.compass) throw new Error('Boussole déjà active.');
      items.compass = true;
      break;
    case 'catalyseur':
      if (items.catalyst) throw new Error('Catalyseur déjà actif.');
      items.catalyst = true;
      break;
    case 'scelle-anti-doublon':
      if (items.unique) throw new Error('Scellé déjà actif.');
      items.unique = true;
      break;
    case 'miroir-codex':
      if (items.mirror || !card || !discoveryIds(player).has(card.id))
        throw new Error(
          'Choisissez un modèle découvert. Un seul miroir peut être actif.',
        );
      items.mirror = card.id;
      break;
    case 'contrat-recherche': {
      const targets = { Commun: 10, Rare: 20, Épique: 30 };
      if (
        items.research ||
        !card ||
        !Object.hasOwn(targets, card.rarity) ||
        discoveryIds(player).has(card.id)
      )
        throw new Error(
          'Choisissez une carte manquante jusqu’à Épique. Un seul contrat peut être actif.',
        );
      items.research = {
        cardId: card.id,
        remaining: targets[card.rarity as keyof typeof targets],
      };
      break;
    }
    case 'jeton-second-choix': {
      if (
        !copy ||
        !items.lastStandard?.includes(copy.id) ||
        !recyclable(copy, player) ||
        copy.level !== 1 ||
        copy.awakening ||
        copy.signature ||
        copy.fusion
      )
        throw new Error(
          'Choisissez une carte intacte du dernier booster standard.',
        );
      const model = standard.find((entry) => entry.id === copy.cardId);
      const options = standard.filter(
        (entry) => entry.rarity === model?.rarity && entry.id !== copy.cardId,
      );
      if (!options.length)
        throw new Error('Aucun autre modèle de la même rareté.');
      player.copies = player.copies.filter((entry) => entry.id !== copy.id);
      items.lastStandard = items.lastStandard.filter(
        (copyId) => copyId !== copy.id,
      );
      addCopies(player, [
        newCopy(options[randomInt(options.length)].id, copy.holo),
      ]);
      break;
    }
    case 'pochette-recyclage':
      if (items.recycle) throw new Error('Pochette déjà active.');
      items.recycle = 10;
      break;
    case 'jeton-troc': {
      if (
        !copy ||
        items.exchange ||
        !eligibleRareDuplicate(player, copy, standard)
      )
        throw new Error('Choisissez un doublon Rare standard disponible.');
      const options = standard.filter(
        (entry) => entry.rarity === 'Rare' && entry.id !== copy.cardId,
      );
      const choices = [];
      for (let i = 0; i < 3 && options.length; i++)
        choices.push(options.splice(randomInt(options.length), 1)[0].id);
      items.exchange = { copyId: copy.id, choices };
      break;
    }
    case 'bon-remise':
      if (items.discount) throw new Error('Remise déjà active.');
      items.discount = true;
      break;
    case 'ticket-reservation': {
      if (reservedOffer(player, now))
        throw new Error('Une offre est déjà réservée.');
      if (payload.day !== day) throw new Error('Le marché a changé.');
      const offer = playerMarketOffers(day, cards, id, player).find(
        (entry) => entry.slot === payload.target,
      );
      if (!offer || boughtToday(player.market, day).has(offer.slot))
        throw new Error('Offre indisponible.');
      items.reservation = { day, offer, expires: now + 86400000 };
      break;
    }
    case 'cle-arriere-boutique':
      if (items.extraDay === day)
        throw new Error('L’offre bonus est déjà révélée.');
      if (!marketOffers(day, cards, id).some((entry) => entry.type === 'card'))
        throw new Error('Étal indisponible.');
      items.extraDay = day;
      break;
    case 'loupe-marchand': {
      const tomorrow = new Date(`${day}T12:00:00Z`);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      const nextDay = parisDay(tomorrow.getTime());
      if (items.preview?.day === nextDay)
        throw new Error('Vous connaissez déjà une offre de demain.');
      const offer = marketOffers(nextDay, cards, id).find(
        (entry) => entry.type === 'card',
      );
      if (!offer) throw new Error('Étal indisponible.');
      items.preview = {
        day: nextDay,
        cardId: offer.cardId,
        holo: offer.holo,
        price: offer.price,
      };
      break;
    }
    case 'sablier-rattrapage': {
      const yesterday = previousDay(day);
      if (!player.streak || player.streak.last !== previousDay(yesterday))
        throw new Error('Le sablier nécessite exactement une journée manquée.');
      player.streak.last = yesterday;
      break;
    }
    case 'bon-rattrapage': {
      const daily = (await playerMissions(db, id, player, new Date(now))).find(
        (entry) => entry.cycle === 'daily',
      );
      if (
        !daily ||
        daily.progress <= 0 ||
        daily.claimed ||
        (items.extension && now < items.extension.until)
      )
        throw new Error('Aucune mission quotidienne à prolonger.');
      const reset = missionPeriods(new Date(now)).dailyReset.getTime();
      items.extension = {
        from: reset,
        until: reset + 86400000,
        progress: daily.progress,
      };
      break;
    }
    case 'contrat-moogle': {
      const target = Number(payload.target);
      if (items.mission || ![1, 3, 5].includes(target))
        throw new Error(
          'Choisissez un objectif. Un seul contrat peut être actif.',
        );
      items.mission = { target, progress: 0, reward: (target + 1) * 200 };
      break;
    }
    case 'cadre-vitrine':
      if (
        !copy ||
        !showcaseCopies(player).includes(copy) ||
        !isShopTheme(theme)
      )
        throw new Error('Choisissez un exemplaire en vitrine.');
      items.frame = copy.id;
      items.frameTheme = theme;
      if (!ownedTheme) (items.frames ??= []).push(theme);
      break;
    case 'certificat': {
      if (
        !copy ||
        !showcaseCopies(player).includes(copy) ||
        items.certificates?.[copy.cardId]
      )
        throw new Error('Choisissez un modèle en vitrine sans certificat.');
      const row = (
        await db.query(
          `SELECT "createdAt", result->>'booster' AS booster, kind FROM "Operation"
         WHERE "playerId"=$1 AND (
           COALESCE(result->'copies', '[]'::jsonb) @> $2::jsonb OR result->'offer'->>'cardId'=$3
         ) ORDER BY "createdAt" LIMIT 1`,
          [id, JSON.stringify([{ cardId: copy.cardId }]), copy.cardId],
        )
      ).rows[0];
      (items.certificates ??= {})[copy.cardId] = row
        ? {
            date: new Date(row.createdAt).toISOString(),
            booster:
              row.booster ??
              (row.kind === 'summon' ? 'Booster standard' : undefined),
          }
        : {};
      break;
    }
    case 'livre-vitrine': {
      const selection = payload.copies;
      if (
        !Array.isArray(selection) ||
        !selection.length ||
        selection.length > 5 ||
        new Set(selection).size !== selection.length ||
        selection.some(
          (copyId) => !player.copies.some((entry) => entry.id === copyId),
        )
      )
        throw new Error('Choisissez un à cinq exemplaires.');
      items.album = { title: limitedText(payload.text, 40), copies: selection };
      break;
    }
    case 'vitrine-echange': {
      const wanted = cards.find((entry) => entry.id === payload.wanted);
      if (!copy || !wanted || wanted.id === copy.cardId)
        throw new Error('Choisissez les deux modèles de l’échange.');
      items.trade = { copyId: copy.id, wanted: wanted.id };
      break;
    }
    case 'sceau-don':
      if (items.gift) throw new Error('Un sceau de don est déjà prêt.');
      items.gift = limitedText(payload.text, 80);
      break;
    case 'dos-booster':
      if (!isShopTheme(theme))
        throw new Error('Choisissez un thème de dos de booster.');
      items.back = theme;
      if (!ownedTheme) (items.backs ??= []).push(theme);
      break;
    case 'encre-signature':
      if (!copy || copy.signature)
        throw new Error('Choisissez un exemplaire sans signature.');
      copy.signature = limitedText(payload.text, 24);
      break;
  }
  if (!ownedTheme) items.inventory[item]!--;
}
