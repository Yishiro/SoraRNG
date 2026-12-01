import { catalog } from '../../../src/server/game';
import { rarities, rates, economy, holoRate } from '../../../src/game/config';
import { standardCards } from '../../../src/game/event-cards';
export async function GET() {
  try {
    const cards = await catalog();
    const base = standardCards(cards);
    return Response.json({
      cards,
      rateVersion: 'standard-v2',
      holoRate: holoRate / 10000,
      cardsPerBooster: economy.cardsPerBooster,
      // Probabilités du booster standard : les 150 cartes de base seulement
      // (les cartes d'hiver ne sortent que du Booster hivernal).
      probabilities: base.map((c) => ({
        id: c.id,
        probability:
          rates[rarities.indexOf(c.rarity)] /
          10000 /
          base.filter((k) => k.rarity === c.rarity).length,
      })),
    });
  } catch {
    return Response.json({ error: 'Catalogue indisponible' }, { status: 503 });
  }
}
