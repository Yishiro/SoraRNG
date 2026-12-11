import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pool, catalog } from '../../../src/server/game';
import GameCard from '../../../src/components/game-card';
import type { Player } from '../../../src/game/core';
import { showcaseCopies } from '../../../src/game/showcase';
import { worlds } from '../../../src/game/worlds';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../src/server/auth';
import { rarities } from '../../../src/game/config';
import { isStandardCardId } from '../../../src/game/event-cards';
import Achievements from '../../../src/components/achievements';
import { membership } from '../../../src/server/community';
import ItemIcon from '../../../src/components/item-icon';
export const dynamic = 'force-dynamic';
export default async function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const row = (
    await pool.query(
      'SELECT name,state,"createdAt" FROM "Player" WHERE id=$1',
      [id],
    )
  ).rows[0];
  if (!row || row.state.moderation?.suspended) notFound();
  const p: Player = row.state;
  const cards = await catalog();
  // Le Codex compte les 150 cartes de base ; les cartes d'événement à part.
  const discovered = [
    ...new Set(p.discoveries ?? p.copies.map((copy) => copy.cardId)),
  ].filter(isStandardCardId).length;
  const owned = new Set(p.copies.map((copy) => copy.cardId));
  const favorites = showcaseCopies(p);
  const album = p.items?.album;
  const albumCopies =
    album?.copies.flatMap((id) => {
      const copy = p.copies.find((entry) => entry.id === id);
      const card = copy && cards.find((entry) => entry.id === copy.cardId);
      return copy && card ? [{ copy, card }] : [];
    }) ?? [];
  const trade = p.items?.trade;
  const offered = cards.find(
    (card) =>
      card.id === p.copies.find((copy) => copy.id === trade?.copyId)?.cardId,
  );
  const wanted = cards.find((card) => card.id === trade?.wanted);
  const discoveries = new Set([...(p.discoveries ?? []), ...owned]);
  const badges = worlds.filter((world) =>
    world.cards.every((id) => discoveries.has(id)),
  );
  const wished = cards.filter((card) => p.wishlist?.includes(card.id));
  const guild = await membership(pool, id);
  // Comparateur : seulement pour un visiteur connecté qui regarde un autre profil.
  const viewerId = (
    (await getServerSession(authOptions))?.user as { id?: string } | undefined
  )?.id;
  const viewer: Player | undefined =
    viewerId && viewerId !== id
      ? (await pool.query('SELECT state FROM "Player" WHERE id=$1', [viewerId]))
          .rows[0]?.state
      : undefined;
  const byRarity = (a: (typeof cards)[number], b: (typeof cards)[number]) =>
    rarities.indexOf(b.rarity) - rarities.indexOf(a.rarity) ||
    a.name.localeCompare(b.name, 'fr');
  const viewerOwned = new Set(viewer?.copies.map((copy) => copy.cardId));
  const count = (state: Player, cardId: string) =>
    state.copies.filter((copy) => copy.cardId === cardId).length;
  const theyOffer = viewer
    ? cards
        .filter((card) => owned.has(card.id) && !viewerOwned.has(card.id))
        .sort(byRarity)
    : [];
  const youOffer = viewer
    ? cards
        .filter((card) => viewerOwned.has(card.id) && !owned.has(card.id))
        .sort(
          (a, b) =>
            Number(p.wishlist?.includes(b.id)) -
              Number(p.wishlist?.includes(a.id)) || byRarity(a, b),
        )
    : [];
  return (
    <main
      className="card-club collector-profile"
      style={{ maxWidth: 1100, margin: 'auto', padding: '60px 25px' }}
    >
      <Link className="text-link" href="/dashboard">
        ← Retour au sanctuaire
      </Link>
      <section className="panel" style={{ marginTop: 25 }}>
        <span className="eyebrow">PROFIL COLLECTIONNEUR · ÉDITION 01</span>
        <h1>{row.name}</h1>
        {(p.titles?.length || guild) && (
          <p className="profile-tags">
            {p.titles?.map((title) => (
              <span key={title} className="profile-title">
                {title}
              </span>
            ))}
            {guild && <span>Guilde · {guild.name}</span>}
          </p>
        )}
        <p>
          {p.copies.length} exemplaires · {discovered}
          /150 modèles découverts · {p.summons} invocations.
        </p>
        <p>
          Membre depuis{' '}
          {new Date(row.createdAt).toLocaleDateString('fr-FR', {
            month: 'long',
            year: 'numeric',
            timeZone: 'Europe/Paris',
          })}
        </p>
        <div className="edition-progress-track">
          <span
            style={{ width: `${Math.min(100, (discovered / 150) * 100)}%` }}
          />
        </div>
        <div className="collection-overview">
          <div>
            <span>Modèles possédés</span>
            <strong>
              {[...owned].filter(isStandardCardId).length}
              <small> / 150</small>
            </strong>
          </div>
          <div>
            <span>Holographiques</span>
            <strong>{p.copies.filter((copy) => copy.holo).length}</strong>
          </div>
          <div>
            <span>Doublons</span>
            <strong>{p.copies.length - owned.size}</strong>
          </div>
          <div>
            <span>Cartes recherchées</span>
            <strong>{wished.length}</strong>
          </div>
        </div>
      </section>
      <section className="panel">
        <span className="eyebrow">LA VITRINE</span>
        <h2>{p.showcase ? 'Exemplaires exposés' : 'Cartes favorites'}</h2>
        {badges.length > 0 && (
          <p>
            Insignes du Carnet · {badges.map((world) => world.name).join(' · ')}
          </p>
        )}
        {!favorites.length && (
          <p>Aucune carte favorite exposée pour le moment.</p>
        )}
        <div className="profile-card-grid">
          {favorites.map((copy, index) => {
            const card = cards.find((card) => card.id === copy.cardId);
            const framed = p.items?.frame === copy.id;
            const certificate = p.items?.certificates?.[copy.cardId];
            return (
              card && (
                <div
                  key={copy.id}
                  className={
                    framed
                      ? `shop-showcase-framed shop-theme-${p.items?.frameTheme ?? 'crepuscule'}`
                      : undefined
                  }
                >
                  {index === 0 && (
                    <span className="eyebrow">Carte vedette</span>
                  )}
                  <GameCard
                    card={card}
                    copy={{ ...copy, locked: false, favorite: false }}
                  />
                  {certificate && (
                    <p className="shop-certificate">
                      <ItemIcon kind="certificat" size={28} />
                      <span>
                        {certificate.date
                          ? `Découverte le ${new Date(certificate.date).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}`
                          : 'Certificat de collectionneur'}
                        {certificate.booster
                          ? ` · ${certificate.booster === 'hiver-2026' ? 'Booster hivernal' : certificate.booster}`
                          : ''}
                      </span>
                    </p>
                  )}
                </div>
              )
            );
          })}
        </div>
      </section>
      {album && albumCopies.length > 0 && (
        <section className="panel shop-profile-album">
          <h2>
            <ItemIcon kind="livre-vitrine" size={42} /> {album.title}
          </h2>
          <div className="profile-card-grid">
            {albumCopies.map(({ copy, card }) => (
              <GameCard
                key={copy.id}
                card={card}
                copy={{ ...copy, locked: false, favorite: false }}
              />
            ))}
          </div>
        </section>
      )}
      {offered && wanted && (
        <section className="panel shop-profile-album">
          <h2>
            <ItemIcon kind="vitrine-echange" size={42} /> Vitrine d’échange
          </h2>
          <p>
            Propose{' '}
            <Link href={`/cards/${offered.id}`}>
              {offered.name} · {offered.version}
            </Link>{' '}
            contre{' '}
            <Link href={`/cards/${wanted.id}`}>
              {wanted.name} · {wanted.version}
            </Link>
            .
          </p>
        </section>
      )}
      {viewer && (
        <section className="panel profile-compare" aria-labelledby="compare">
          <span className="eyebrow">Comparer nos collections</span>
          <h2 id="compare">Ce que vous pourriez échanger</h2>
          <div className="compare-columns">
            <div>
              <h3>
                {row.name} possède, pas vous ({theyOffer.length})
              </h3>
              <ul className="wishlist-list">
                {theyOffer.slice(0, 24).map((card) => (
                  <li key={card.id}>
                    <span>
                      <Link href={`/cards/${card.id}`}>{card.name}</Link>
                      <small>
                        {card.version} · {card.rarity}
                      </small>
                    </span>
                    <span>
                      {count(p, card.id) > 1
                        ? `${count(p, card.id)} exemplaires`
                        : '1 exemplaire'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>
                Vous possédez, pas {row.name} ({youOffer.length})
              </h3>
              <ul className="wishlist-list">
                {youOffer.slice(0, 24).map((card) => (
                  <li key={card.id}>
                    <span>
                      <Link href={`/cards/${card.id}`}>{card.name}</Link>
                      <small>
                        {card.version} · {card.rarity}
                      </small>
                    </span>
                    <span>
                      {p.wishlist?.includes(card.id)
                        ? 'Dans sa liste'
                        : `${count(viewer, card.id)} chez vous`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Link className="outline" href="/exchanges">
            Proposer un échange direct
          </Link>
        </section>
      )}
      <Achievements
        player={p}
        cards={cards}
        title="Succès de ce collectionneur"
      />
      <section className="panel wishlist-panel">
        <span className="eyebrow">LES PROCHAINES RENCONTRES</span>
        <h2>Wishlist</h2>
        <p>Les cartes que {row.name} souhaite collectionner.</p>
        <ul className="wishlist-list">
          {wished.map((card) => (
            <li key={card.id}>
              <span>
                <Link href={`/cards/${card.id}`}>{card.name}</Link>
                <small>
                  {card.version} · {card.rarity}
                </small>
              </span>
              <span>{owned.has(card.id) ? 'Possédée' : 'Recherchée'}</span>
            </li>
          ))}
        </ul>
        {!wished.length && <p>Aucune carte recherchée pour le moment.</p>}
      </section>
    </main>
  );
}
