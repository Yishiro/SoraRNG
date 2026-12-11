import type { MarketOffer } from './black-market';
import type { Copy, Player } from './core';

export const shopItems = {
  'charme-provenance': {
    name: 'Charme de provenance',
    group: 'Booster',
    description:
      'Attire une carte du monde choisi dès qu’un tirage standard a une rareté compatible.',
    price: 1200,
    target: 'origin',
  },
  'boussole-codex': {
    name: 'Boussole du Codex',
    group: 'Booster',
    description: 'Favorise une découverte dans le prochain booster standard.',
    price: 1800,
    target: '',
  },
  catalyseur: {
    name: 'Catalyseur de Sora',
    group: 'Atelier',
    description:
      'Réduit de 25 % les fragments du prochain éveil payé en fragments.',
    price: 1400,
    target: '',
  },
  'ticket-reservation': {
    name: 'Ticket de réservation',
    group: 'Marché',
    description: 'Réservez une offre du marché noir pendant 24 h.',
    price: 500,
    target: 'offer',
  },
  'cadre-vitrine': {
    name: 'Cadre de vitrine',
    group: 'Profil',
    description:
      'Encadre un exemplaire exposé. Collectionnez les trois thèmes.',
    price: 2400,
    target: 'showcase',
  },
  'scelle-anti-doublon': {
    name: 'Scellé anti-doublon',
    group: 'Booster',
    description:
      'Évite les doublons dans le prochain booster standard si le tirage le permet.',
    price: 650,
    target: '',
  },
  'jeton-second-choix': {
    name: 'Jeton de second choix',
    group: 'Booster',
    description:
      'Remplacez une carte du dernier booster standard par une carte de même rareté.',
    price: 1500,
    target: 'reroll',
  },
  'miroir-codex': {
    name: 'Miroir du Codex',
    group: 'Booster',
    description:
      'Désignez un modèle découvert. S’il tombe au prochain booster standard, gagnez 30 fragments.',
    price: 350,
    target: 'known',
  },
  'contrat-recherche': {
    name: 'Contrat de recherche',
    group: 'Booster',
    description:
      'Choisissez une carte manquante jusqu’à Épique. Elle est attribuée après 10, 20 ou 30 boosters standard selon sa rareté.',
    price: 2400,
    target: 'missing',
  },
  'pochette-recyclage': {
    name: 'Pochette de recyclage',
    group: 'Atelier',
    description:
      'Offre 2 fragments supplémentaires sur chacun des 10 prochains doublons recyclés.',
    price: 550,
    target: '',
  },
  'jeton-troc': {
    name: 'Jeton de troc',
    group: 'Atelier',
    description:
      'Échangez un doublon Rare et 10 fragments contre l’un de trois modèles Rares proposés.',
    price: 750,
    target: 'duplicate',
  },
  'bon-remise': {
    name: 'Bon de remise',
    group: 'Marché',
    description:
      'Retire 10 % du prochain achat au marché noir, jusqu’à 1 000 Munny.',
    price: 400,
    target: '',
  },
  'cle-arriere-boutique': {
    name: 'Clé de l’arrière-boutique',
    group: 'Marché',
    description:
      'Révèle une septième offre personnelle jusqu’à minuit. Une fois par jour.',
    price: 650,
    target: '',
  },
  'loupe-marchand': {
    name: 'Loupe du marchand',
    group: 'Marché',
    description: 'Révèle une carte qui figurera dans votre étal demain.',
    price: 300,
    target: '',
  },
  'vitrine-echange': {
    name: 'Vitrine d’échange',
    group: 'Profil',
    description:
      'Affichez sur votre profil une carte proposée et un modèle recherché.',
    price: 1400,
    target: 'trade',
  },
  'sablier-rattrapage': {
    name: 'Sablier de rattrapage',
    group: 'Missions',
    description: 'Répare une journée manquée dans votre série de connexion.',
    price: 850,
    target: '',
  },
  'bon-rattrapage': {
    name: 'Bon de rattrapage',
    group: 'Missions',
    description: 'Accorde 24 h de plus à une mission quotidienne entamée.',
    price: 250,
    target: '',
  },
  'contrat-moogle': {
    name: 'Contrat de Moogle',
    group: 'Missions',
    description:
      'Choisissez une mission bonus de 1, 3 ou 5 boosters standard pour 400, 800 ou 1 200 Munny.',
    price: 300,
    target: 'mission',
  },
  certificat: {
    name: 'Certificat de collectionneur',
    group: 'Profil',
    description:
      'Exposer la date de découverte et le booster d’origine, si l’historique les contient.',
    price: 650,
    target: 'showcase',
  },
  'livre-vitrine': {
    name: 'Livre de vitrine',
    group: 'Profil',
    description:
      'Ajoutez au profil une page thématique réunissant jusqu’à cinq exemplaires.',
    price: 2200,
    target: 'album',
  },
  'sceau-don': {
    name: 'Sceau de don',
    group: 'Profil',
    description:
      'Ajoute un motif et un court message à votre prochain don Discord.',
    price: 300,
    target: 'gift',
  },
  'dos-booster': {
    name: 'Dos de booster',
    group: 'Profil',
    description:
      'Personnalise le dos des cartes. Collectionnez les trois thèmes.',
    price: 1700,
    target: 'back',
  },
  'encre-signature': {
    name: 'Encre de signature',
    group: 'Profil',
    description:
      'Signe visuellement un exemplaire et affiche la signature dans les échanges.',
    price: 850,
    target: 'copy',
  },
} as const;

export type ShopItem = keyof typeof shopItems;
export const shopItemIds = Object.keys(shopItems) as ShopItem[];
export const shopItemImage = (id: ShopItem) => `/assets/items/shop/${id}.webp`;
export const shopThemes = {
  crepuscule: 'Crépuscule',
  arendelle: 'Arendelle',
  illusiopolis: 'Illusiopolis',
} as const;
export type ShopTheme = keyof typeof shopThemes;

export function isShopTheme(value: unknown): value is ShopTheme {
  return typeof value === 'string' && Object.hasOwn(shopThemes, value);
}

export function isShopItem(value: unknown): value is ShopItem {
  return typeof value === 'string' && Object.hasOwn(shopItems, value);
}

export type ShopState = {
  inventory: Partial<Record<ShopItem, number>>;
  world?: string;
  compass?: true;
  catalyst?: true;
  unique?: true;
  mirror?: string;
  research?: { cardId: string; remaining: number };
  recycle?: number;
  discount?: true;
  extraDay?: string;
  preview?: { day: string; cardId: string; holo: boolean; price: number };
  reservation?: { day: string; offer: MarketOffer; expires: number };
  trade?: { copyId: string; wanted: string };
  exchange?: { copyId: string; choices: string[] };
  frame?: string;
  frameTheme?: ShopTheme;
  frames?: ShopTheme[];
  certificates?: Record<string, { date?: string; booster?: string }>;
  album?: { title: string; copies: string[] };
  gift?: string;
  back?: ShopTheme;
  backs?: ShopTheme[];
  mission?: { target: number; progress: number; reward: number };
  extension?: { from: number; until: number; progress: number };
  lastStandard?: string[];
};

export function shopState(player: Player) {
  return (player.items ??= { inventory: {} });
}

export function marketItemPrice(offer: MarketOffer, items?: ShopState) {
  return (
    offer.price -
    (items?.discount ? Math.min(1000, Math.floor(offer.price / 10)) : 0)
  );
}

export function awakeningFragments(price: number, items?: ShopState) {
  return items?.catalyst ? Math.ceil(price * 0.75) : price;
}

export const recycleBonusFragments = 2;

export function recycleBonusUses(player: Player, copies: Copy[]) {
  const remaining = player.items?.recycle;
  if (!remaining) return 0;
  const counts = new Map<string, number>();
  for (const copy of player.copies)
    counts.set(copy.cardId, (counts.get(copy.cardId) ?? 0) + 1);
  let uses = 0;
  for (const copy of copies) {
    const count = counts.get(copy.cardId) ?? 0;
    counts.set(copy.cardId, count - 1);
    if (count > 1) uses++;
    if (uses === remaining) break;
  }
  return uses;
}
