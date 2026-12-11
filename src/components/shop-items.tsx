'use client';

import { useState } from 'react';
import type { Card, Player } from '../game/core';
import { discoveryIds } from '../game/collection';
import { standardCards } from '../game/event-cards';
import { showcaseCopies } from '../game/showcase';
import { worlds } from '../game/worlds';
import {
  shopItems,
  shopItemIds,
  shopThemes,
  type ShopItem,
  type ShopTheme,
} from '../game/shop-items';
import ItemIcon from './item-icon';
import { activeEffects } from '../game/active-effects';

export default function ShopItems({
  player,
  cards,
  busy,
  now,
  onBuy,
  onUse,
  inventory = false,
}: {
  player?: Player;
  cards: Card[];
  busy: boolean;
  now: number;
  onBuy: (item: ShopItem) => void;
  onUse: (payload: Record<string, unknown>) => void;
  // Inventaire : seulement les objets possédés, sans bouton d'achat.
  inventory?: boolean;
}) {
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const [group, setGroup] = useState<string>('Tous');
  const items = player?.items;
  const owned = (id: ShopItem) =>
    (items?.inventory[id] ?? 0) > 0 ||
    Boolean(
      (id === 'cadre-vitrine' && items?.frames?.length) ||
      (id === 'dos-booster' && items?.backs?.length),
    );
  const listed = inventory ? shopItemIds.filter(owned) : shopItemIds;
  const groups = ['Tous', ...new Set(listed.map((id) => shopItems[id].group))];
  const byId = new Map(cards.map((card) => [card.id, card]));
  const model = (id: string) => byId.get(id)?.name ?? id;
  const quantity = (id: ShopItem) => items?.inventory[id] ?? 0;
  const active = activeEffects(player, now, model)
    .filter(
      (effect) =>
        !effect.id.startsWith('boost-') && !effect.id.startsWith('elixir-'),
    )
    .map((effect) => effect.label);

  return (
    <section
      className="panel shop-objects"
      aria-labelledby="shop-objects-title"
    >
      <h2 id="shop-objects-title">
        {inventory ? 'Objets' : 'Objets de la boutique'}
      </h2>
      <div className="shop-object-filters" role="group" aria-label="Catégories">
        {groups.map((name) => (
          <button
            type="button"
            className={group === name ? 'primary' : 'outline'}
            aria-pressed={group === name}
            key={name}
            onClick={() => {
              setGroup(name);
              setSelected(null);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {!inventory && active.length > 0 && (
        <p className="shop-active-items">{active.join(' · ')}</p>
      )}
      {items?.mission && (
        <div className="mission-row">
          <ItemIcon kind="contrat-moogle" size={40} />
          <div>
            <h3>Contrat de Moogle</h3>
            <p>
              {items.mission.progress} / {items.mission.target} boosters ·{' '}
              {items.mission.reward} Munny
            </p>
          </div>
          <button
            className="outline"
            disabled={busy || items.mission.progress < items.mission.target}
            onClick={() => onUse({ action: 'claim-moogle' })}
          >
            Récupérer
          </button>
        </div>
      )}
      {items?.exchange && (
        <div className="shop-object-choices">
          <h3>Choisissez votre carte Rare</h3>
          {items.exchange.choices.map((id) => (
            <button
              type="button"
              className="outline"
              key={id}
              disabled={busy || (player?.fragments ?? 0) < 10}
              onClick={() => onUse({ action: 'finish-exchange', target: id })}
            >
              {model(id)} · 10 fragments
            </button>
          ))}
          <button
            type="button"
            className="outline"
            disabled={busy}
            onClick={() => onUse({ action: 'cancel-exchange' })}
          >
            Abandonner le troc
          </button>
        </div>
      )}
      <div className="shop-grid shop-object-grid">
        {inventory && !listed.length && (
          <p className="ranking-note">
            Aucun objet pour l’instant. Ils s’achètent dans la Boutique.
          </p>
        )}
        {listed
          .filter((id) => group === 'Tous' || shopItems[id].group === group)
          .map((id) => {
            const item = shopItems[id];
            const themes =
              id === 'cadre-vitrine'
                ? items?.frames
                : id === 'dos-booster'
                  ? items?.backs
                  : undefined;
            const canUse = quantity(id) > 0 || Boolean(themes?.length);
            return (
              <article key={id} className="purchase shop-object">
                <ItemIcon kind={id} size={78} />
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                {player && (
                  <small>
                    En poche · {quantity(id)}
                    {themes?.length ? ` · ${themes.length}/3 thèmes` : ''}
                  </small>
                )}
                <div className="shop-object-actions">
                  {inventory ? null : id === 'boussole-codex' ? (
                    <a href="#black-market-title">Disponible au marché noir</a>
                  ) : (
                    <button
                      type="button"
                      className="primary"
                      aria-label={`Acheter ${item.name}`}
                      disabled={
                        !player ||
                        busy ||
                        player.munny < item.price ||
                        quantity(id) >= 99 ||
                        themes?.length === 3
                      }
                      onClick={() => onBuy(id)}
                    >
                      {item.price.toLocaleString('fr-FR')} Munny
                    </button>
                  )}
                  {quantity(id) > 0 && item.target === 'offer' && (
                    <a href="#black-market-title">Choisir une offre</a>
                  )}
                  {canUse && item.target !== 'offer' && (
                    <button
                      type="button"
                      className="outline"
                      disabled={busy}
                      onClick={() =>
                        item.target
                          ? setSelected(selected === id ? null : id)
                          : onUse({ item: id })
                      }
                    >
                      {selected === id
                        ? 'Fermer'
                        : themes?.length
                          ? 'Équiper'
                          : 'Utiliser'}
                    </button>
                  )}
                </div>
                {player && selected === id && canUse && (
                  <ItemForm
                    key={id}
                    id={id}
                    player={player}
                    cards={cards}
                    busy={busy}
                    onUse={onUse}
                  />
                )}
              </article>
            );
          })}
      </div>
    </section>
  );
}

function ItemForm({
  id,
  player,
  cards,
  busy,
  onUse,
}: {
  id: ShopItem;
  player: Player;
  cards: Card[];
  busy: boolean;
  onUse: (payload: Record<string, unknown>) => void;
}) {
  const [value, setValue] = useState('');
  const [wanted, setWanted] = useState('');
  const [text, setText] = useState('');
  const [theme, setTheme] = useState('');
  const [selection, setSelection] = useState<string[]>([]);
  const type = shopItems[id].target;
  const known = discoveryIds(player);
  const standard = standardCards(cards);
  const byId = new Map(cards.map((card) => [card.id, card]));
  const showcased = new Set(showcaseCopies(player).map((copy) => copy.id));
  const copyOptions = player.copies
    .filter((copy) => {
      if (type === 'showcase') return showcased.has(copy.id);
      if (type === 'reroll')
        return player.items?.lastStandard?.includes(copy.id);
      if (type === 'duplicate')
        return (
          !copy.holo &&
          byId.get(copy.cardId)?.rarity === 'Rare' &&
          player.copies.some(
            (other) => other.id !== copy.id && other.cardId === copy.cardId,
          )
        );
      if (type === 'copy') return !copy.signature;
      return true;
    })
    .map((copy) => ({
      value: copy.id,
      label: `${byId.get(copy.cardId)?.name ?? copy.cardId} · Niv. ${copy.level}${copy.holo ? ' · Holo' : ''} · ${copy.id.slice(0, 6)}`,
    }));
  const options =
    type === 'origin'
      ? worlds
          .filter((world) => world.cards.some((id) => byId.has(id)))
          .map((world) => ({ value: world.name, label: world.name }))
      : type === 'known' || type === 'missing'
        ? standard
            .filter((card) =>
              type === 'known'
                ? known.has(card.id)
                : !known.has(card.id) &&
                  ['Commun', 'Rare', 'Épique'].includes(card.rarity),
            )
            .map((card) => ({
              value: card.id,
              label: `${card.name} · ${card.version}`,
            }))
        : type === 'mission'
          ? [1, 3, 5].map((target) => ({
              value: String(target),
              label: `${target} booster(s) · ${(target + 1) * 200} Munny`,
            }))
          : copyOptions;
  const needsText = ['gift', 'album', 'copy'].includes(type);
  const needsTarget = type !== 'gift' && type !== 'album' && type !== 'back';
  const needsTheme = id === 'cadre-vitrine' || id === 'dos-booster';
  const ownedThemes =
    id === 'cadre-vitrine' ? player.items?.frames : player.items?.backs;
  return (
    <form
      className="shop-object-form"
      onSubmit={(event) => {
        event.preventDefault();
        onUse({
          item: id,
          target: value,
          wanted,
          text,
          theme,
          copies: selection,
        });
      }}
    >
      {needsTheme && (
        <label>
          Thème
          <select
            required
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
          >
            <option value="">Choisir un thème</option>
            {(Object.keys(shopThemes) as ShopTheme[]).map((key) => (
              <option
                key={key}
                value={key}
                disabled={
                  !ownedThemes?.includes(key) && !player.items?.inventory[id]
                }
              >
                {shopThemes[key]}
                {ownedThemes?.includes(key) ? ' · débloqué' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      {needsTarget && (
        <label>
          {type === 'origin'
            ? 'Monde'
            : type === 'mission'
              ? 'Objectif'
              : 'Carte'}
          <select
            required
            value={value}
            onChange={(event) => setValue(event.target.value)}
          >
            <option value="">
              {options.length ? 'Choisir' : 'Aucune option disponible'}
            </option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {type === 'trade' && (
        <label>
          Modèle recherché
          <select
            required
            value={wanted}
            onChange={(event) => setWanted(event.target.value)}
          >
            <option value="">Choisir</option>
            {cards.map((card) => (
              <option key={card.id} value={card.id}>
                {card.name} · {card.version}
              </option>
            ))}
          </select>
        </label>
      )}
      {type === 'album' && (
        <fieldset className="shop-album-selection">
          <legend>Exemplaires · {selection.length}/5</legend>
          <div>
            {copyOptions.map((option) => {
              const checked = selection.includes(option.value);
              return (
                <label key={option.value}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && selection.length >= 5}
                    onChange={() =>
                      setSelection(
                        checked
                          ? selection.filter((id) => id !== option.value)
                          : [...selection, option.value],
                      )
                    }
                  />
                  {option.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {needsText && (
        <label>
          {type === 'album'
            ? 'Titre de la page'
            : type === 'gift'
              ? 'Message du don'
              : 'Signature'}
          <input
            required
            maxLength={type === 'album' ? 40 : type === 'gift' ? 80 : 24}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      )}
      <button
        className="primary"
        disabled={
          busy ||
          (needsTarget && !value) ||
          (needsTheme && !theme) ||
          (type === 'album' && !selection.length)
        }
        type="submit"
      >
        Confirmer
      </button>
    </form>
  );
}
