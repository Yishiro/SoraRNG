// Libellés français des opérations enregistrées dans "Operation" et "EconomyOperation".
const labels: Record<string, string> = {
  baseline: 'État initial du journal',
  'account.create': 'Création du compte',
  unattributed: 'Modification sans attribution',
  daily: 'Bonus quotidien',
  bonus: 'Bonus Discord',
  deposit: 'Dépôt en banque',
  withdraw: 'Retrait bancaire',
  donate: 'Don',
  double: 'Double ou rien',
  roulette: 'Roulette',
  coinflip: 'Pile ou face',
  dice: 'Duel de dés',
  guess: 'Nombre mystère',
  summon: 'Ouverture de booster',
  shop: 'Boutique',
  'shop-item': 'Objet de boutique',
  mission: 'Récompense de quête',
  'claim-all': 'Récompenses groupées',
  settings: 'Préférences',
  lock: 'Verrouillage d’une carte',
  favorite: 'Favori',
  wishlist: 'Liste de souhaits',
  showcase: 'Vitrine',
  recycle: 'Recyclage',
  'recycle-all': 'Recyclage des doublons',
  upgrade: 'Amélioration',
  awaken: 'Éveil',
  awakening: 'Éveil',
  trade: 'Échange direct',
  'admin.adjust': 'Ajustement staff',
  'resources.adjust': 'Ajustement staff',
  'admin.items': 'Objets offerts par l’équipe',
  'items.grant': 'Objets offerts par l’équipe',
  'auction.bid': 'Mise / remboursement aux enchères',
  'auction.settle': 'Fin d’enchère',
  'auction.create': 'Mise en vente',
  'challenge.answer': 'Défi remporté',
  streak: 'Série de connexion',
  'codex-reward': 'Palier du Codex',
  advent: 'Calendrier de l’Avent',
  potion: 'Potion de chance',
  market: 'Marché noir',
  'arena.reward': 'Récompense d’arène',
};

export function operationLabel(kind: string) {
  return labels[kind] ?? labels[kind.split('.')[0]] ?? kind;
}

export function signedMunny(delta: number) {
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
  return `${sign}${Math.abs(delta).toLocaleString('fr-FR')} Munny`;
}
