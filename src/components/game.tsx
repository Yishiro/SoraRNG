'use client';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { signIn, signOut } from 'next-auth/react';
import {
  Crown,
  Sparkles,
  LayoutGrid,
  BookOpen,
  WandSparkles,
  Gavel,
  Handshake,
  Megaphone,
  Users,
  Map as MapIcon,
  ShoppingBag,
  ScrollText,
  Trophy,
  Settings,
  ChevronRight,
  Gem,
  Star,
  X,
  Shield,
  Compass,
  Menu,
  Search,
  RotateCcw,
  Swords,
  Gift,
  Backpack,
} from 'lucide-react';
import type { Card, Copy, Player } from '../game/core';
import {
  collectionCopies,
  revealBaseline,
  type RevealBaseline,
} from '../game/collection-tools';
import Reveal from './reveal';
import SummonLounge from './summon-lounge';
import FinancePanel from './finance-panel';
import Wishlist from './wishlist';
import WorldBook from './world-book';
import ShowcaseEditor from './showcase-editor';
import Trades from './trades';
import BoostShop from './boost-shop';
import BlackMarket from './black-market';
import { summonOdds } from '../game/boosts';
import { elixirOdds, elixirs, isElixir, pendingElixirs } from '../game/potions';
import AuctionMarket from './auction-market';
import AuctionListing from './auction-listing';
import CollectorDialog from './collector-dialog';
import GameCard from './game-card';
import Codex from './codex';
import Missions from './missions';
import Admin from './admin';
import GettingStarted from './getting-started';
import { getCardLegend } from '../game/card-legends';
import ListedCards from './listed-cards';
import NotificationInbox from './notification-inbox';
import RecentDrops from './recent-drops';
import DashboardWelcome from './dashboard-welcome';
import DashboardNext from './dashboard-next';
import RecentCards from './recent-cards';
import CopyWorkshop from './copy-workshop';
import StreakCard from './streak-card';
import CodexRewards from './codex-rewards';
import Guild from './guild';
import Board from './board';
import ThemedBoosters from './themed-boosters';
import RecycleWorkshop from './recycle-workshop';
import Leaderboards from './leaderboards';
import Arena from './arena';
import AdventCalendar from './advent-calendar';
import type { AdventClaim } from '../game/advent';
import { isStandardCardId, standardCards } from '../game/event-cards';
import Events from './events';
import ActivityFeed from './activity-feed';
import Quests from './quests';
import Achievements from './achievements';
import type { QuestStatus } from '../game/quests';
import SummonRates from './summon-rates';
import ShopCounter from './shop-counter';
import ShopItems from './shop-items';
import Inventory from './inventory';
import SettingsPanel from './settings-panel';
import AdventureLog, { type HistoryEntry } from './adventure-log';
import SessionKeeper from './session-keeper';
import {
  restoreAction,
  saveAction,
  clearAction,
  sameAction,
  type PendingAction,
} from '../game/reliable-action';
import type { MissionStatus } from '../game/missions';
import { authMessage } from '../game/auth-messages';

const pageDescriptions: Record<string, string> = {
  guild: 'Rejoignez une guilde et atteignez ensemble l’objectif de la semaine.',
  board:
    'Publiez ce que vous cherchez ou proposez, et trouvez un partenaire d’échange.',
  worlds:
    'Complétez les pages du Carnet et affichez vos insignes sur votre profil.',
  exchanges:
    'Proposez des exemplaires à un autre joueur et confirmez chacun votre accord.',
  summon:
    'Choisissez votre booster, ouvrez le sceau et découvrez vos cinq cartes.',
  collection:
    'Retrouvez vos exemplaires, vos favoris et vos cartes holographiques.',
  codex:
    'Explorez les 150 cartes et suivez vos découvertes à travers les mondes.',
  upgrade: 'Choisissez un exemplaire pour améliorer son niveau ou son éveil.',
  trade:
    'Vendez vos cartes et enchérissez sur celles des autres collectionneurs.',
  missions: 'Consultez vos objectifs et récupérez les récompenses disponibles.',
  shop: 'Échangez vos Munny contre des tickets et des fragments.',
  inventory: 'Tous vos objets, potions et élixirs, et les effets en cours.',
  advent: 'Un cadeau à choisir chaque jour, et le grand cadeau le 24 décembre.',
  arena:
    'Composez votre équipe et affrontez les défenses des autres joueurs de votre ligue.',
  leaderboards: 'La saison du mois, son podium et les meilleures collections.',
  events: 'Les rendez-vous de l’équipe et l’actualité des collectionneurs.',
  settings: 'Adaptez les animations et gérez votre connexion.',
};
const mobileDestinations = [
  ['dashboard', 'Accueil', LayoutGrid],
  ['summon', 'Boosters', Sparkles],
  ['collection', 'Cartes', BookOpen],
  ['missions', 'Objectifs', ScrollText],
] as const;
const normalizeSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim();

const rarityNames = [
  'Commun',
  'Rare',
  'Épique',
  'Légendaire',
  'Mythique',
  'Secret',
];
const nav = [
  ['dashboard', 'Accueil', LayoutGrid],
  ['summon', 'Boosters', Sparkles],
  ['collection', 'Ma collection', BookOpen],
  ['codex', 'Codex', Compass],
  ['upgrade', 'Progression', WandSparkles],
  ['trade', 'Marché', Gavel],
  ['exchanges', 'Échanges directs', Handshake],
  ['board', 'Annonces', Megaphone],
  ['guild', 'Guilde', Users],
  ['worlds', 'Carnet des mondes', MapIcon],
  ['shop', 'Boutique', ShoppingBag],
  ['inventory', 'Inventaire', Backpack],
  ['missions', 'Missions', ScrollText],
  ['arena', 'Arène', Swords],
  ['leaderboards', 'Classements', Trophy],
  ['events', 'Événements', Star],
  ['settings', 'Paramètres', Settings],
] as const;
type Snapshot = {
  id: string;
  name: string;
  state: Player;
  cards: Card[];
  missions?: MissionStatus[];
  quests?: QuestStatus[];
  staffRole?: 'admin' | 'moderator' | 'player';
  history: HistoryEntry[];
};
export default function Game({ section }: { section: string }) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [publicCards, setPublicCards] = useState<Card[]>([]);
  const [message, setMessage] = useState('');
  // Les confirmations s'affichent en bas de l'écran et disparaissent seules.
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 7000);
    return () => clearTimeout(timer);
  }, [message]);
  const [sending, setBusy] = useState(false);
  const [adventClaim, setAdventClaim] = useState<{
    playerId: string;
    reward: AdventClaim;
  } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const busy =
    sending || Boolean(pendingAction && pendingAction.playerId === data?.id);
  const submitting = useRef(false);
  const snapshotVersion = useRef(0);
  const [search, setSearch] = useState('');
  const [rarity, setRarity] = useState('Toutes');
  const [holo, setHolo] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [sort, setSort] = useState('name');
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [moreFilters, setMoreFilters] = useState(false);
  const [minLevel, setMinLevel] = useState(1);
  const [minAwakening, setMinAwakening] = useState(0);
  const [groupCharacters, setGroupCharacters] = useState(false);
  const [collectionDetails, setCollectionDetails] = useState(false);
  const [openingBaseline, setOpeningBaseline] = useState<RevealBaseline>({
    discoveries: [],
    owned: {},
  });
  const [mobile, setMobile] = useState(false);
  const [reveal, setReveal] = useState<Copy[]>([]);
  const [revealEffects, setRevealEffects] = useState<string[]>([]);
  const [demoReveal, setDemoReveal] = useState(false);
  const [revealTone, setRevealTone] = useState<'gold' | 'violet' | 'silver'>(
    'gold',
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [providers, setProviders] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!mobile) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const menu = document.getElementById('game-navigation');
    const focusTimer = setTimeout(
      () => menu?.querySelector<HTMLElement>('a,button')?.focus(),
      0,
    );
    function keyboard(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobile(false);
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(
        menu?.querySelectorAll<HTMLElement>(
          'a[href],button:not(:disabled),summary',
        ) ?? [],
      ).filter((item) => item.getClientRects().length > 0);
      if (!items?.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !menu?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !menu?.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    }
    function resize() {
      if (window.innerWidth > 700) setMobile(false);
    }
    document.addEventListener('keydown', keyboard);
    window.addEventListener('resize', resize);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', keyboard);
      window.removeEventListener('resize', resize);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [mobile]);
  async function refresh(force = false, quiet = false) {
    const version = ++snapshotVersion.current;
    const res = await fetch('/api/game');
    const body = await res.json();
    if (version !== snapshotVersion.current || (submitting.current && !force))
      return;
    if (res.ok) setData(body);
    else if (res.status === 401 || res.status === 403) {
      setData(null);
      setSelected(null);
      setReveal([]);
      if (!quiet)
        setMessage(
          res.status === 401 ? authMessage('SessionRequired') : body.error,
        );
    }
  }
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const initialSync = setTimeout(() => {
      setNow(Date.now());
      try {
        setCollectionDetails(
          localStorage.getItem('sorarng.collection-details') === 'true',
        );
      } catch {}
      void refresh(false, true).catch(() => {});
    }, 0);
    void fetch('/api/auth/providers')
      .then((r) => r.json())
      .then((p) => setProviders(Boolean(p.discord)))
      .catch(() => {});
    void fetch('/api/catalog')
      .then(async (r) => {
        if (r.ok) setPublicCards((await r.json()).cards);
      })
      .catch(() => {});
    const sync = () => {
      if (document.visibilityState === 'visible' && !submitting.current)
        void refresh(false, true).catch(() => {});
    };
    const syncTimer = setInterval(sync, 15000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(timer);
      clearTimeout(initialSync);
      clearInterval(syncTimer);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(
      () => setPendingAction(data?.id ? restoreAction(data.id) : null),
      0,
    );
    return () => clearTimeout(timer);
  }, [data?.id]);
  async function perform(request: PendingAction) {
    if (submitting.current || request.playerId !== data?.id) return;
    submitting.current = true;
    snapshotVersion.current++;
    setBusy(true);
    setMessage('');
    saveAction(request);
    setPendingAction(request);
    let uncertain = true;
    try {
      const response = await fetch(request.path, {
        signal: AbortSignal.timeout(15000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: request.key,
          kind: request.kind,
          payload: request.payload,
        }),
      });
      if (
        response.status >= 400 &&
        response.status < 500 &&
        ![401, 403].includes(response.status)
      ) {
        uncertain = false;
        clearAction(request);
        setPendingAction(null);
      }
      const result = await response.json();
      if ([401, 403].includes(response.status)) {
        uncertain = false;
        setData(null);
        setSelected(null);
        setReveal([]);
        throw new Error(
          response.status === 401
            ? authMessage('SessionRequired')
            : result.error,
        );
      }
      if (!response.ok)
        throw new Error(result.error ?? 'Réponse serveur indisponible.');
      uncertain = false;
      clearAction(request);
      setPendingAction(null);
      if (result.copies) {
        setOpeningBaseline(request.baseline ?? { discoveries: [], owned: {} });
        setDemoReveal(false);
        setRevealTone(
          request.payload.mode === 'multi' ||
            request.payload.mode === 'themed-multi'
            ? 'violet'
            : 'gold',
        );
        setRevealEffects(Array.isArray(result.effects) ? result.effects : []);
        setReveal(result.copies);
        const openingMessages = [];
        const appliedElixirs: unknown[] = Array.isArray(result.elixirs)
          ? result.elixirs
          : [result.elixir];
        for (const appliedElixir of appliedElixirs)
          if (isElixir(appliedElixir)) {
            const count = result.elixirUses?.[appliedElixir] ?? 1;
            openingMessages.push(
              `${elixirs[appliedElixir].name} appliqué à ${count} booster${count > 1 ? 's' : ''}.`,
            );
          }
        if (result.researchReward) {
          const reward = cards.find(
            (card) => card.id === result.researchReward.cardId,
          );
          openingMessages.push(
            `Contrat de recherche terminé · ${reward?.name ?? result.researchReward.cardId} rejoint votre collection.`,
          );
        }
        if (Array.isArray(result.potions) && result.potions.length)
          openingMessages.push(
            `Bonus : ${result.potions.length > 1 ? `${result.potions.length} potions trouvées` : 'une potion trouvée'} dans vos boosters ! Retrouvez vos potions dans la Boutique.`,
          );
        if (openingMessages.length) setMessage(openingMessages.join(' '));
      } else if (request.path === '/api/economy') {
        setMessage(
          request.kind === 'bonus'
            ? `${result.amount.toLocaleString('fr-FR')} Munny récupérés.`
            : `${result.amount.toLocaleString('fr-FR')} Munny ${request.kind === 'deposit' ? 'déposés à la banque' : 'retirés de la banque'}. Disponible : ${result.wallet.toLocaleString('fr-FR')} Munny · Épargne : ${BigInt(result.bank).toLocaleString('fr-FR')} Munny.`,
        );
      } else if (request.kind === 'advent') {
        const { gift, munny, tickets, fragments } = result as AdventClaim;
        setAdventClaim({
          playerId: request.playerId,
          reward: { gift, munny, tickets, fragments },
        });
      } else if (request.kind === 'claim-all') {
        setMessage(
          result.claimed
            ? `${result.claimed} récompense(s) récupérée(s) · ${result.munny.toLocaleString('fr-FR')} Munny, ${result.tickets} ticket(s), ${result.fragments} fragments.`
            : 'Aucune récompense à réclamer pour l’instant.',
        );
      } else if (request.kind === 'recycle-all') {
        setMessage(
          `${result.recycled} doublon(s) recyclé(s) · +${result.gain.toLocaleString('fr-FR')} ${result.currency === 'munny' ? 'Munny' : 'fragments'}.`,
        );
      } else setMessage('Votre progression a été enregistrée.');
      try {
        await refresh(true);
      } catch {
        setMessage(
          'Opération enregistrée. L’affichage n’a pas pu être actualisé ; actualisez la page pour retrouver votre solde.',
        );
      }
    } catch (error) {
      setMessage(
        uncertain
          ? 'La réponse n’a pas pu être confirmée. Utilisez « Reprendre l’opération » pour retrouver son résultat.'
          : error instanceof Error
            ? error.message
            : 'Connexion interrompue. Reprenez l’opération en attente pour vérifier son résultat.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function requestAction(
    path: PendingAction['path'],
    kind: string,
    payload: Record<string, unknown>,
  ) {
    if (!data || submitting.current) return;
    const existing =
      restoreAction(data.id) ??
      (pendingAction?.playerId === data.id ? pendingAction : null);
    if (existing) {
      setPendingAction(existing);
      if (sameAction(existing, { path, kind, payload }))
        await perform(existing);
      else
        setMessage(
          'Reprenez d’abord l’opération en attente pour confirmer son résultat.',
        );
      return;
    }
    await perform({
      playerId: data.id,
      key: crypto.randomUUID(),
      path,
      kind,
      payload,
      ...(kind === 'summon'
        ? {
            baseline: revealBaseline(
              data.state.copies,
              data.state.discoveries ?? data.state.copies.map((c) => c.cardId),
            ),
          }
        : {}),
    });
  }
  async function act(kind: string, payload: Record<string, unknown> = {}) {
    await requestAction('/api/game', kind, payload);
  }
  const player = data?.state;
  const openingOdds = elixirOdds(
    summonOdds(player, now),
    pendingElixirs(player),
  );
  async function financeAction(kind: string, payload: Record<string, unknown>) {
    await requestAction('/api/economy', kind, payload);
  }
  const cards = data?.cards ?? publicCards;
  const discovered = [
    ...new Set(player?.discoveries ?? player?.copies.map((c) => c.cardId)),
  ].filter(isStandardCardId).length;
  const baseCards = standardCards(cards);
  const active = nav.find((n) => n[0] === section);
  const sectionTitle =
    active?.[1] ??
    (section === 'advent' ? 'Calendrier de l’Avent' : 'Administration');
  const eligibleCopies = collectionCopies(player?.copies ?? [], {
    holo,
    favorites,
    duplicates: duplicatesOnly,
    minLevel,
    minAwakening,
  });
  const filtered = cards
    .filter(
      (c) =>
        normalizeSearch(`${c.name} ${c.version} ${c.id}`).includes(
          normalizeSearch(search),
        ) &&
        (rarity === 'Toutes' || c.rarity === rarity) &&
        eligibleCopies.some((copy) => copy.cardId === c.id),
    )
    .sort((a, b) =>
      sort === 'rarity'
        ? rarityNames.indexOf(b.rarity) - rarityNames.indexOf(a.rarity)
        : a.name.localeCompare(b.name, 'fr'),
    );
  const hasFilters = Boolean(
    search ||
    rarity !== 'Toutes' ||
    holo ||
    favorites ||
    duplicatesOnly ||
    minLevel !== 1 ||
    minAwakening !== 0 ||
    groupCharacters,
  );
  const visibleCopies = eligibleCopies.filter((copy) =>
    filtered.some((card) => card.id === copy.cardId),
  ).length;
  function resetFilters() {
    setSearch('');
    setRarity('Toutes');
    setHolo(false);
    setFavorites(false);
    setSort('name');
    setDuplicatesOnly(false);
    setMinLevel(1);
    setMinAwakening(0);
    setGroupCharacters(false);
  }
  const selectedCopy = player?.copies.find((c) => c.id === selected);
  function cardView(card: Card, copy?: Copy, quantity = 1) {
    return (
      <GameCard
        key={copy?.id ?? card.id}
        card={card}
        copy={copy}
        quantity={quantity}
        onManage={setSelected}
        showDetails={section !== 'collection' || collectionDetails}
      />
    );
  }
  function collectionTiles(models: Card[]) {
    return models.flatMap((card) => {
      const groups = new Map<string, Copy[]>();
      for (const copy of eligibleCopies.filter((c) => c.cardId === card.id)) {
        const key = [
          copy.holo,
          copy.level,
          copy.awakening,
          copy.locked,
          copy.favorite,
        ].join(':');
        groups.set(key, [...(groups.get(key) ?? []), copy]);
      }
      return [...groups.values()].map((group) =>
        cardView(card, group[0], group.length),
      );
    });
  }
  useEffect(() => {
    if (section !== 'collection') return;
    const id = new URLSearchParams(window.location.search).get('copy');
    if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return;
    const timer = setTimeout(() => setSelected(id), 0);
    return () => clearTimeout(timer);
  }, [section]);
  return (
    <div
      className={`app-shell card-club ${player ? 'is-connected' : ''}`}
      data-reduced={player?.reducedMotion}
    >
      <a href="#main-content" className="skip-to-content">
        Aller au contenu
      </a>
      <aside
        id="game-navigation"
        className={mobile ? 'sidebar open' : 'sidebar'}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setMobile(false);
        }}
      >
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>
            SORA<span className="brand-light">RNG</span>
            <small>COLLECTION DE CARTES</small>
          </span>
        </Link>
        <div className="nav-label">NAVIGATION</div>
        <nav>
          {nav.map(([url, label, Icon]) => (
            <Link
              onClick={() => setMobile(false)}
              className={section === url ? 'active' : ''}
              href={`/${url}`}
              aria-current={section === url ? 'page' : undefined}
              key={url}
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </Link>
          ))}
          <Link
            onClick={() => setMobile(false)}
            className={section === 'advent' ? 'active' : ''}
            href="/advent"
            aria-current={section === 'advent' ? 'page' : undefined}
          >
            <Gift size={19} aria-hidden="true" /> Calendrier de l’Avent
          </Link>
          {data?.staffRole && data.staffRole !== 'player' && (
            <Link
              onClick={() => setMobile(false)}
              className={section === 'admin' ? 'active' : ''}
              href="/admin"
            >
              <Shield size={19} /> Administration
            </Link>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="world-status">
            SoraRNG <span>Édition 01</span>
          </div>
          <p>
            Un projet de fans indépendant.
            <br />
            Collectionnez, découvrez, échangez.
          </p>
        </div>
      </aside>
      {mobile && (
        <button
          className="navigation-backdrop"
          aria-label="Fermer la navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-shell">
        <SessionKeeper />
        <header>
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              onClick={() => setMobile(!mobile)}
              aria-label="Navigation"
              aria-controls="game-navigation"
              aria-expanded={mobile}
            >
              <Menu />
            </button>
            <span className="crumb-root">SoraRNG</span>
            <ChevronRight size={14} className="crumb-root" />
            <strong>{sectionTitle}</strong>
          </div>
          <div className="header-right">
            {data && <NotificationInbox key={data.id} cards={data.cards} />}
            <span className="currency">
              <Gem size={16} />
              {player ? player.munny.toLocaleString('fr-FR') : '—'}{' '}
              <small>Munny</small>
            </span>
            <button
              className="avatar"
              onClick={() =>
                data
                  ? void signOut()
                  : providers
                    ? void signIn('discord')
                    : setMessage(
                        'La connexion Discord est momentanément indisponible. Réessayez plus tard.',
                      )
              }
              aria-label={data ? 'Déconnexion' : 'Connexion Discord'}
            >
              {data ? data.name.slice(0, 2).toUpperCase() : '✦'}
            </button>
          </div>
        </header>
        <RecentDrops
          hidden={reveal.length > 0}
          reducedMotion={player?.reducedMotion}
        />
        <main id="main-content" tabIndex={-1}>
          {!(section === 'dashboard' && player) && section !== 'summon' && (
            <div className="page-heading">
              <div>
                <h1>
                  {section === 'dashboard'
                    ? 'Collection Kingdom Hearts'
                    : sectionTitle}
                </h1>
                <p>
                  {section === 'dashboard'
                    ? 'Découvrez les cartes et commencez votre collection avec Discord.'
                    : (pageDescriptions[section] ??
                      'Gérez votre aventure dans le royaume.')}
                </p>
              </div>
              {section === 'codex' && data && (
                <Link className="workshop-chip" href={`/profile/${data.id}`}>
                  Voir mon profil collectionneur
                </Link>
              )}
            </div>
          )}
          {pendingAction &&
            pendingAction.playerId === data?.id &&
            !sending &&
            !selectedCopy && (
              <div className="notice pending-action" role="alert">
                <div>
                  <strong>Une opération attend confirmation</strong>
                  <p>
                    La réponse a été interrompue. Reprenez la même opération :
                    si elle a déjà abouti, son résultat sera retrouvé sans
                    nouveau débit.
                  </p>
                </div>
                <button
                  className="primary"
                  onClick={() => void perform(pendingAction)}
                >
                  Reprendre l’opération
                </button>
              </div>
            )}
          {message && (
            <div className="notice toast" role="status">
              <span>{message}</span>
              <button
                className="icon-button"
                onClick={() => setMessage('')}
                aria-label="Fermer"
              >
                <X size={16} />
              </button>
            </div>
          )}
          {!data && section !== 'dashboard' && (
            <div className="connect-banner">
              <span>
                <Shield size={17} /> Votre aventure est sauvegardée avec votre
                compte Discord.
              </span>
              <button
                disabled={!providers}
                onClick={() => void signIn('discord')}
              >
                {providers ? 'Connecter Discord' : 'Connexion indisponible'}{' '}
                <ChevronRight size={14} />
              </button>
            </div>
          )}
          {section === 'dashboard' && (
            <>
              <DashboardWelcome
                player={player}
                name={data?.name}
                discovered={discovered}
              />
              <GettingStarted
                player={player}
                now={now}
                busy={busy}
                canConnect={providers}
                onConnect={() => void signIn('discord')}
                onClaim={() => void act('daily')}
              />
            </>
          )}
          {section === 'dashboard' && player && (
            <StreakCard
              player={player}
              now={now}
              busy={busy}
              onClaim={() => void act('streak')}
            />
          )}
          {section === 'dashboard' && player && (
            <div id="wallet">
              <FinancePanel
                player={player}
                now={now}
                busy={busy}
                onAction={(kind, payload) => void financeAction(kind, payload)}
              />
            </div>
          )}
          {section === 'dashboard' && player && (
            <DashboardNext
              quests={data?.quests ?? []}
              busy={busy}
              onClaim={(quest) =>
                void act('quest', { quest: quest.id, cycle: quest.cycle })
              }
            />
          )}
          {section === 'dashboard' && player && (
            <RecentCards player={player} cards={cards} />
          )}
          {section === 'summon' && (
            <SummonLounge
              player={player}
              odds={openingOdds}
              now={now}
              busy={sending}
              pending={Boolean(
                pendingAction && pendingAction.playerId === data?.id,
              )}
              ready={baseCards.length === 150}
              onSummon={(mode) => void act('summon', { mode })}
              cardName={(id) => cards.find((c) => c.id === id)?.name ?? id}
            />
          )}
          {section === 'summon' && (
            <ThemedBoosters
              player={player}
              now={now}
              busy={sending}
              onOpen={(booster, multi) =>
                void act('summon', {
                  mode: multi ? 'themed-multi' : 'themed',
                  booster,
                })
              }
            />
          )}
          {section === 'summon' && (
            <SummonRates
              cards={cards}
              odds={openingOdds}
              elixirs={pendingElixirs(player)}
            />
          )}
          {section === 'codex' && (
            <>
              {player && (
                <>
                  <CodexRewards
                    player={player}
                    busy={busy}
                    onClaim={(milestone) =>
                      void act('codex-reward', { milestone })
                    }
                  />
                  <Wishlist
                    cards={cards}
                    player={player}
                    busy={busy}
                    onChange={(cardId, wanted) =>
                      void act('wishlist', { cardId, wanted })
                    }
                  />
                </>
              )}
              <Codex
                cards={baseCards}
                eventCards={cards.filter((c) => !isStandardCardId(c.id))}
                player={player}
              />
            </>
          )}
          {section === 'worlds' && <WorldBook cards={cards} player={player} />}
          {section === 'exchanges' &&
            (data ? (
              <Trades
                userId={data.id}
                copies={data.state.copies}
                cards={cards}
                onChange={() => refresh(true)}
              />
            ) : (
              <p>Connectez-vous avec Discord pour proposer un échange.</p>
            ))}
          {section === 'collection' && player && (
            <ShowcaseEditor
              key={JSON.stringify(player.showcase ?? null)}
              player={player}
              cards={cards}
              busy={busy}
              onSave={(copies) => void act('showcase', { copies })}
            />
          )}
          {section === 'collection' && data && (
            <ListedCards
              key={data.id}
              cards={cards}
              copyCount={data.state.copies.length}
            />
          )}
          {(section === 'collection' || section === 'upgrade') && (
            <section className="panel">
              {player && (
                <div
                  className="collection-overview"
                  aria-label="Résumé de la collection"
                >
                  <div>
                    <span>Modèles possédés</span>
                    <strong>
                      {new Set(player.copies.map((copy) => copy.cardId)).size}
                      <small> / 150</small>
                    </strong>
                  </div>
                  <div>
                    <span>Holographiques</span>
                    <strong>
                      {player.copies.filter((copy) => copy.holo).length}
                    </strong>
                  </div>
                  <div>
                    <span>Doublons</span>
                    <strong>
                      {player.copies.length -
                        new Set(player.copies.map((copy) => copy.cardId)).size}
                    </strong>
                  </div>
                  <div>
                    <span>Favoris</span>
                    <strong>
                      {player.copies.filter((copy) => copy.favorite).length}
                    </strong>
                  </div>
                </div>
              )}
              {player && section === 'collection' && (
                <RecycleWorkshop
                  player={player}
                  cards={cards}
                  busy={busy}
                  onRecycle={(copyIds) => void act('recycle-many', { copyIds })}
                  onRecycleAll={(payload) => void act('recycle-all', payload)}
                />
              )}
              <div className="filter-row">
                <div className="collection-search">
                  <Search size={17} aria-hidden="true" />
                  <input
                    aria-label="Rechercher une carte"
                    placeholder="Nom, version ou identifiant…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      className="icon-button"
                      aria-label="Effacer la recherche"
                      onClick={() => setSearch('')}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
                <select
                  aria-label="Rareté"
                  value={rarity}
                  onChange={(e) => setRarity(e.target.value)}
                >
                  {['Toutes', ...rarityNames].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={holo}
                    onChange={(e) => setHolo(e.target.checked)}
                  />{' '}
                  Holographiques
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={favorites}
                    onChange={(e) => setFavorites(e.target.checked)}
                  />{' '}
                  Favoris
                </label>
                <select
                  aria-label="Trier les cartes"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="name">Nom</option>
                  <option value="rarity">Rareté</option>
                </select>
              </div>
              <details
                className="collection-more"
                open={moreFilters}
                onToggle={(event) => setMoreFilters(event.currentTarget.open)}
              >
                <summary>Plus de filtres et d’options</summary>
                <label className="collection-density">
                  <input
                    type="checkbox"
                    checked={collectionDetails}
                    onChange={(event) => {
                      setCollectionDetails(event.target.checked);
                      try {
                        localStorage.setItem(
                          'sorarng.collection-details',
                          String(event.target.checked),
                        );
                      } catch {}
                    }}
                  />{' '}
                  Afficher les légendes dans la grille
                </label>
                <div className="advanced-collection-filters">
                  <label>
                    <input
                      type="checkbox"
                      checked={duplicatesOnly}
                      onChange={(e) => setDuplicatesOnly(e.target.checked)}
                    />{' '}
                    Doublons uniquement
                  </label>
                  <label>
                    Niveau minimum
                    <input
                      type="number"
                      min="1"
                      max="70"
                      value={minLevel}
                      onChange={(e) =>
                        setMinLevel(
                          Math.max(
                            1,
                            Math.min(70, Number(e.target.value) || 1),
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    Éveil minimum
                    <select
                      value={minAwakening}
                      onChange={(e) => setMinAwakening(Number(e.target.value))}
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n === 0 ? 'Tous les éveils' : `Éveil ${n} et plus`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Affichage
                    <select
                      value={groupCharacters ? 'character' : 'grid'}
                      onChange={(e) =>
                        setGroupCharacters(e.target.value === 'character')
                      }
                    >
                      <option value="grid">Grille de cartes</option>
                      <option value="character">Par personnage ou nom</option>
                    </select>
                  </label>
                </div>
                <p className="collection-filter-help">
                  Les doublons sont les modèles possédés plusieurs fois dans
                  l’inventaire disponible, toutes finitions confondues. Les
                  filtres s’appliquent aux exemplaires.
                </p>
              </details>
              <div className="collection-results">
                <p role="status">
                  {filtered.length} modèle{filtered.length > 1 ? 's' : ''} ·{' '}
                  {visibleCopies} exemplaire{visibleCopies > 1 ? 's' : ''}{' '}
                  affiché{visibleCopies > 1 ? 's' : ''}
                </p>
                {hasFilters && (
                  <button className="text-link" onClick={resetFilters}>
                    <RotateCcw size={13} /> Réinitialiser les filtres
                  </button>
                )}
              </div>
              {groupCharacters ? (
                <div className="character-groups">
                  {[...new Set(filtered.map((c) => c.name))].map((name) => (
                    <section key={name}>
                      <h3>
                        {name}{' '}
                        <small>
                          {filtered.filter((c) => c.name === name).length}{' '}
                          modèle(s)
                        </small>
                      </h3>
                      <div className="cards-grid">
                        {collectionTiles(
                          filtered.filter((c) => c.name === name),
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="cards-grid">{collectionTiles(filtered)}</div>
              )}
              {!filtered.length && (
                <div className="empty">
                  <BookOpen size={48} strokeWidth={1} />
                  <h2>
                    {hasFilters
                      ? 'Aucune carte ne correspond'
                      : cards.length
                        ? player
                          ? 'Aucun exemplaire disponible'
                          : 'Retrouvez votre collection'
                        : 'Le Codex attend ses premières pages'}
                  </h2>
                  <p>
                    {hasFilters
                      ? 'Essayez un autre nom ou retirez un filtre pour retrouver vos cartes.'
                      : cards.length
                        ? player
                          ? 'Vos cartes aux enchères sont présentées au-dessus. Ouvrez un booster pour enrichir votre collection.'
                          : 'Connectez votre compte Discord pour retrouver vos cartes et vos ventes.'
                        : 'Le fichier catalogue de 150 cartes est nécessaire pour ouvrir les invocations et explorer les modèles.'}
                  </p>
                  {hasFilters && (
                    <button className="outline" onClick={resetFilters}>
                      <RotateCcw size={15} /> Effacer les filtres
                    </button>
                  )}
                  <Link className="outline" href="/summon">
                    Voir les invocations <ChevronRight size={15} />
                  </Link>
                </div>
              )}
            </section>
          )}
          {section === 'shop' && (
            <ShopCounter
              player={player}
              busy={busy}
              onBuy={(item) => void act('shop', { item })}
            />
          )}
          {section === 'shop' && (
            <BoostShop
              player={player}
              busy={busy}
              now={now}
              onBuy={(kind) => void act('shop', { item: `boost-${kind}` })}
              onDrink={(kind) => void act('potion', { kind })}
            />
          )}
          {section === 'shop' && (
            <BlackMarket
              player={player}
              playerId={data?.id}
              cards={cards}
              now={now}
              busy={busy}
              onBuy={(slot, day) => void act('market', { slot, day })}
              onReserve={(slot, day) =>
                void act('shop-item', {
                  item: 'ticket-reservation',
                  target: slot,
                  day,
                })
              }
              onCompass={() => void act('shop', { item: 'boussole-codex' })}
            />
          )}
          {section === 'shop' && (
            <ShopItems
              player={player}
              cards={cards}
              busy={busy}
              now={now}
              onBuy={(item) => void act('shop', { item })}
              onUse={(payload) => void act('shop-item', payload)}
            />
          )}
          {section === 'inventory' &&
            (player ? (
              <Inventory
                player={player}
                cards={cards}
                busy={busy}
                now={now}
                onDrink={(kind) => void act('potion', { kind })}
                onUse={(payload) => void act('shop-item', payload)}
              />
            ) : (
              <p>Connectez-vous avec Discord pour voir votre inventaire.</p>
            ))}
          {section === 'missions' && player && (
            <div className="action-row">
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => void act('claim-all')}
              >
                Tout réclamer
              </button>
            </div>
          )}
          {section === 'missions' && player && (
            <Quests
              quests={data?.quests ?? []}
              busy={busy}
              now={now}
              onClaim={(quest) =>
                void act('quest', { quest: quest.id, cycle: quest.cycle })
              }
            />
          )}
          {section === 'missions' && (
            <Missions
              player={player}
              missions={data?.missions ?? []}
              busy={busy}
              onDaily={() => void act('daily')}
              dayKey={new Date(now).toISOString().slice(0, 10)}
              now={now}
              onClaim={(id) => void act('mission', { mission: id })}
            />
          )}
          {section === 'missions' && player && (
            <Achievements player={player} cards={cards} />
          )}
          {section === 'settings' && (
            <SettingsPanel
              player={player}
              busy={busy}
              signedIn={Boolean(data)}
              onSaved={() => refresh(true)}
              onToggleMotion={() =>
                void act('settings', { reducedMotion: !player?.reducedMotion })
              }
            />
          )}
          {section === 'trade' &&
            (player && data ? (
              <Suspense fallback={<p>Chargement du marché…</p>}>
                <AuctionMarket
                  userId={data.id}
                  wallet={player.munny}
                  cards={cards}
                  onChange={() => refresh(true)}
                />
              </Suspense>
            ) : (
              <section className="panel">
                <h2>Marché aux enchères</h2>
                <p>
                  Connectez-vous avec Discord pour vendre vos cartes ou
                  enchérir.
                </p>
                <button
                  className="primary"
                  onClick={() => void signIn('discord')}
                >
                  Se connecter avec Discord
                </button>
              </section>
            ))}
          {section === 'advent' && (
            <AdventCalendar
              player={player}
              now={now}
              busy={busy}
              reward={
                adventClaim && adventClaim.playerId === data?.id
                  ? adventClaim.reward
                  : null
              }
              onDismiss={() => setAdventClaim(null)}
              onOpen={(gift) => act('advent', { gift })}
              unlimited={data?.staffRole === 'admin'}
            />
          )}
          {section === 'arena' &&
            (player && data ? (
              <Arena player={player} playerId={data.id} cards={cards} />
            ) : (
              <p>Connectez-vous avec Discord pour entrer dans l’arène.</p>
            ))}
          {section === 'leaderboards' && <Leaderboards playerId={data?.id} />}
          {section === 'events' && (
            <>
              <Events />
              <ActivityFeed cards={cards} />
            </>
          )}
          {section === 'guild' &&
            (player && data ? (
              <Guild
                player={player}
                playerId={data.id}
                busy={busy}
                onAction={(kind, payload) => act(kind, payload)}
              />
            ) : (
              <p>Connectez-vous avec Discord pour rejoindre une guilde.</p>
            ))}
          {section === 'board' && (
            <Board
              player={player}
              playerId={data?.id}
              cards={cards}
              busy={busy}
              onAction={(kind, payload) => act(kind, payload)}
            />
          )}
          {section === 'admin' && <Admin />}
          {data && section === 'dashboard' && (
            <AdventureLog
              history={data.history}
              onReplay={(copies) => {
                setRevealTone(copies.length > 1 ? 'violet' : 'gold');
                setDemoReveal(false);
                setReveal(copies);
              }}
            />
          )}
          <footer>
            <span>
              <Crown size={14} /> SORARNG <small>· Collection de cartes.</small>
            </span>
            <span>Collection indépendante · Aucun achat réel</span>
          </footer>
        </main>
      </div>
      <nav className="mobile-dock" aria-label="Navigation rapide">
        {mobileDestinations.map(([url, label, Icon]) => (
          <Link
            key={url}
            href={`/${url}`}
            aria-current={section === url ? 'page' : undefined}
          >
            <Icon size={20} />
            <span>{label}</span>
          </Link>
        ))}
        <button
          onClick={() => setMobile(true)}
          aria-label="Tous les menus"
          aria-controls="game-navigation"
          aria-expanded={mobile}
        >
          <Menu size={20} />
          <span>Plus</span>
        </button>
      </nav>
      {selectedCopy && (
        <CollectorDialog
          title={`Exemplaire · ${cards.find((c) => c.id === selectedCopy.cardId)?.name}`}
          busy={sending}
          onClose={() => setSelected(null)}
        >
          {pendingAction && pendingAction.playerId === data?.id && !sending && (
            <div className="notice pending-action" role="alert">
              <p>
                La réponse de cette opération est incertaine. Retrouvez son
                résultat avant de modifier cet exemplaire.
              </p>
              <button
                className="primary"
                onClick={() => void perform(pendingAction)}
              >
                Reprendre l’opération
              </button>
            </div>
          )}
          <div className="collection-detail">
            <div className="collection-detail-card">
              {cards.find((c) => c.id === selectedCopy.cardId) && (
                <GameCard
                  card={cards.find((c) => c.id === selectedCopy.cardId)!}
                  copy={selectedCopy}
                  showDetails={false}
                />
              )}
            </div>
            <section className="collection-detail-info">
              <h2>{cards.find((c) => c.id === selectedCopy.cardId)?.name}</h2>
              <p>
                Niveau {selectedCopy.level} · Éveil {selectedCopy.awakening}/5 ·{' '}
                {selectedCopy.holo ? 'Holographique' : 'Standard'}
              </p>
              <small>Exemplaire {selectedCopy.id}</small>
              {getCardLegend(selectedCopy.cardId) && (
                <p className="detail-legend">
                  {getCardLegend(selectedCopy.cardId)}
                </p>
              )}
              {player && cards.find((c) => c.id === selectedCopy.cardId) && (
                <CopyWorkshop
                  key={selectedCopy.id}
                  card={cards.find((c) => c.id === selectedCopy.cardId)!}
                  copy={selectedCopy}
                  player={player}
                  busy={busy}
                  onAction={(kind, payload) => void act(kind, payload)}
                />
              )}
              {section === 'collection' && !pendingAction && (
                <AuctionListing
                  key={selectedCopy.id}
                  copy={selectedCopy}
                  onBusy={setBusy}
                  onListed={async () => {
                    setMessage(
                      'Votre carte est mise aux enchères pour 24 heures.',
                    );
                    await refresh(true);
                    setSelected(null);
                  }}
                />
              )}
            </section>
          </div>
        </CollectorDialog>
      )}
      {reveal.length > 0 && (
        <Reveal
          effects={revealEffects}
          copies={reveal}
          baseline={openingBaseline}
          cards={cards}
          reduced={player?.reducedMotion ?? false}
          tone={revealTone}
          demo={demoReveal}
          customBack={player?.items?.back}
          onClose={() => setReveal([])}
        />
      )}
    </div>
  );
}
