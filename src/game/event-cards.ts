// Cartes d'événement : catalogue à part, tiré seulement par leur booster à
// thème. Le catalogue de base (KH-001 à KH-150), ses taux, le Codex « /150 »
// et ses paliers ne changent pas : ces cartes n'y sont pas comptées.
import { caps, rarities } from './config';
import type { Card } from './core';

type EventCardSource = {
  id: string;
  name: string;
  version: string;
  origin: string;
  rarity: (typeof rarities)[number];
  affinity: string;
  role: string;
  type: string;
};

export const eventId = 'hiver-2026';

const c = (
  n: number,
  name: string,
  version: string,
  origin: string,
  rarity: EventCardSource['rarity'],
  affinity: string,
  role: string,
  type = 'Personnage',
): EventCardSource => ({
  id: `KH-${n}`,
  name,
  version,
  origin,
  rarity,
  affinity,
  role,
  type,
});

// Raretés validées par le propriétaire le 1er décembre 2026.
export const winterCards: EventCardSource[] = [
  c(
    151,
    'Lutin de Noël',
    'Atelier du Père Noël',
    'KH2',
    'Commun',
    'Neutre',
    'Soutien',
    'Personnage secondaire',
  ),
  c(
    152,
    'Lutine de Noël',
    'Atelier du Père Noël',
    'KH2',
    'Commun',
    'Neutre',
    'Soutien',
    'Personnage secondaire',
  ),
  c(
    153,
    'Sans-cœur Soldat de plomb',
    'Ville de Noël',
    'KH2',
    'Commun',
    'Ténèbres',
    'Attaquant',
  ),
  c(
    154,
    'Chien en pain d’épices',
    'Esprit de Noël',
    'KHUX',
    'Commun',
    'Rêve',
    'Agile',
  ),
  c(
    155,
    'Chat en pain d’épices',
    'Esprit de Noël',
    'KHUX',
    'Commun',
    'Rêve',
    'Agile',
  ),
  c(
    156,
    'Sans-cœur Cube glacé',
    'Classique',
    '358/2 Days',
    'Commun',
    'Glace',
    'Défenseur',
  ),
  c(
    157,
    'Sans-cœur Cristal neigeux',
    'Classique',
    '358/2 Days',
    'Commun',
    'Glace',
    'Mage',
  ),
  c(158, 'Sora', 'Ville de Noël', 'KH2FM', 'Rare', 'Lumière', 'Polyvalent'),
  c(159, 'Donald', 'Ville de Noël', 'KH2FM', 'Rare', 'Magie', 'Mage'),
  c(160, 'Dingo', 'Ville de Noël', 'KH2FM', 'Rare', 'Terre', 'Défenseur'),
  c(
    161,
    'Rennes du Père Noël',
    'Attelage du traîneau',
    'KH2',
    'Rare',
    'Vent',
    'Agile',
    'Personnage secondaire',
  ),
  c(
    162,
    'Rennes squelettes',
    'Traîneau de Jack',
    'KH2',
    'Rare',
    'Ténèbres',
    'Agile',
    'Personnage secondaire',
  ),
  c(
    163,
    'Am, Stram et Gram',
    'Farceurs de la Ville d’Halloween',
    'KH2',
    'Rare',
    'Illusion',
    'Agile',
    'Personnage secondaire',
  ),
  c(
    164,
    'Grand bonhomme de neige',
    'Fête d’hiver',
    'KHX',
    'Rare',
    'Glace',
    'Défenseur',
    'Ennemi',
  ),
  c(
    165,
    'Olaf',
    'Arendelle',
    'KH3',
    'Rare',
    'Glace',
    'Soutien',
    'Personnage secondaire',
  ),
  c(
    166,
    'Anna',
    'Arendelle',
    'KH3',
    'Rare',
    'Neutre',
    'Polyvalent',
    'Personnage secondaire',
  ),
  c(
    167,
    'Jack Skellington',
    'Père Noël d’Halloween',
    'KH2',
    'Épique',
    'Ténèbres',
    'Mage',
  ),
  c(168, 'Père Noël', 'Ville de Noël', 'KH2', 'Épique', 'Lumière', 'Soutien'),
  c(
    169,
    'L’Expérience',
    'Boss de la Ville de Noël',
    'KH2',
    'Épique',
    'Néant',
    'Attaquant',
    'Ennemi',
  ),
  c(
    170,
    'Guimauve',
    'Gardien de glace',
    'KH3',
    'Épique',
    'Glace',
    'Défenseur',
    'Ennemi',
  ),
  c(
    171,
    'Sac à cadeaux',
    'Événement de Noël 2014',
    'KHX',
    'Épique',
    'Neutre',
    'Défenseur',
    'Ennemi',
  ),
  c(
    172,
    'Bête de glace',
    'Événement de Noël',
    'KHUX',
    'Épique',
    'Glace',
    'Attaquant',
    'Ennemi',
  ),
  c(
    173,
    'Renne enragé',
    'Événement de Noël 2014',
    'KHX',
    'Épique',
    'Vent',
    'Attaquant',
    'Ennemi',
  ),
  c(174, 'Elsa', 'Robe de couronnement', 'KH3', 'Épique', 'Glace', 'Mage'),
  c(
    175,
    'Citrouille décisive',
    'Keyblade emblématique',
    'KH2',
    'Épique',
    'Lumière',
    'Objet',
    'Équipement collection',
  ),
  c(
    176,
    'Serpent de givre',
    'Illustration Ultimania',
    'KH3',
    'Épique',
    'Glace',
    'Attaquant',
    'Ennemi',
  ),
  c(
    177,
    'Sora',
    'Forme Vaillance de Noël',
    'KH2FM',
    'Légendaire',
    'Feu',
    'Attaquant',
  ),
  c(
    178,
    'Sora',
    'Forme Sagesse de Noël',
    'KH2FM',
    'Légendaire',
    'Magie',
    'Mage',
  ),
  c(
    179,
    'Sora',
    'Forme Maîtrise de Noël',
    'KH2FM',
    'Légendaire',
    'Lumière',
    'Polyvalent',
  ),
  c(
    180,
    'Sora',
    'Forme Limite de Noël',
    'KH2FM',
    'Légendaire',
    'Lumière',
    'Polyvalent',
  ),
  c(181, 'Elsa', 'Reine des neiges', 'KH3', 'Légendaire', 'Glace', 'Mage'),
  c(
    182,
    'Serpent de givre',
    'Boss d’Arendelle',
    'KH3',
    'Légendaire',
    'Glace',
    'Attaquant',
    'Ennemi',
  ),
  c(
    183,
    'Traîneau des fêtes',
    'Boss de raid de Noël',
    'KHUX',
    'Légendaire',
    'Vent',
    'Attaquant',
    'Ennemi',
  ),
  c(184, 'Roxas', 'Père Noël', 'KHUX', 'Légendaire', 'Lumière', 'Agile'),
  c(
    185,
    'Sora',
    'Forme ultime de Noël',
    'KH2FM',
    'Mythique',
    'Lumière',
    'Attaquant',
  ),
  c(
    186,
    'Sora',
    'Anti-forme de Noël',
    'KH2FM',
    'Mythique',
    'Ténèbres',
    'Attaquant',
  ),
  c(
    187,
    'Sora',
    'Père Noël illustré',
    'KHUX',
    'Mythique',
    'Lumière',
    'Polyvalent',
  ),
  c(188, 'Sora', 'Père Noël', 'KH', 'Secret', 'Lumière', 'Polyvalent'),
  c(189, 'Sora', 'Nuit de Noël', 'CoM', 'Secret', 'Lumière', 'Mage'),
];

export const winterCardIds = winterCards.map((card) => card.id);

const eventCardIds = new Set(winterCardIds);

// Carte du catalogue de base : toute carte qui n'est pas une carte d'événement.
export function isStandardCardId(id: string) {
  return !eventCardIds.has(id);
}

export function standardCards<T extends { id: string }>(cards: T[]) {
  return cards.filter((card) => isStandardCardId(card.id));
}

// Fiches de carte au format du catalogue, avec les taux du booster d'hiver
// (taux de rareté sur 10 000 répartis entre les cartes de la rareté).
export function eventCatalog(
  rates: readonly number[],
  holoRate: number,
): Card[] {
  return winterCards.map((card) => {
    const index = rarities.indexOf(card.rarity);
    const modelRate =
      rates[index] /
      100 /
      winterCards.filter((c) => c.rarity === card.rarity).length;
    return {
      ...card,
      maxLevel: caps[index],
      event: eventId,
      personnage: card.name,
      origine: card.origin,
      rarete: card.rarity,
      affinite: card.affinity,
      type_carte: card.type,
      niveau_max: caps[index],
      taux_modele_pct: modelRate,
      finition_holo_pct: holoRate / 100,
      taux_holo_precis_pct: (modelRate * holoRate) / 10000,
      obtenable: 'Booster hivernal',
      echangeable: 'Oui',
    };
  });
}
