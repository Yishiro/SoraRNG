import type { PoolClient } from 'pg';
import type { Card, Player } from '../game/core';
import { codexClaimKey, codexRewardStatus } from '../game/codex-rewards';
import { bonusNext, claimBonus } from '../game/finance';
import { pruneQuestClaims } from '../game/quests';
import { claimStreak, streakStatus } from '../game/streak';
import { playerMissions } from './missions';
import { playerQuests } from './quests';
import { applyShopItem } from './shop-items';

export function grantMission(
  player: Player,
  mission: Awaited<ReturnType<typeof playerMissions>>[number],
) {
  player.claimed.push(mission.claimKey);
  player.munny += mission.munny;
  player.tickets += mission.tickets;
  player.fragments += mission.fragments;
}

export function grantCodex(
  player: Player,
  milestone: ReturnType<typeof codexRewardStatus>[number],
) {
  player.claimed.push(codexClaimKey(milestone.id));
  player.munny += milestone.munny;
  if (milestone.title)
    player.titles = [...new Set([...(player.titles ?? []), milestone.title])];
}

export async function claimAllRewards(
  db: PoolClient,
  id: string,
  player: Player,
  cards: Card[],
  now: number,
) {
  const date = new Date(now);
  const before = {
    munny: player.munny,
    tickets: player.tickets,
    fragments: player.fragments,
  };
  const dailyBonus = bonusNext(player, 'daily') <= now;
  const streak = streakStatus(player, now).claimable;
  if (dailyBonus) claimBonus(player, 'daily', now);
  if (streak) claimStreak(player, now);
  let claimed = Number(dailyBonus) + Number(streak);
  for (const mission of await playerMissions(db, id, player, date)) {
    if (!mission.claimable) continue;
    grantMission(player, mission);
    claimed++;
  }
  player.claimed = pruneQuestClaims(player.claimed, date);
  const currentClaims = { bonuses: Number(dailyBonus), dailyQuests: 0 };
  const daily = (
    await playerQuests(db, id, player, cards, date, currentClaims)
  ).filter((quest) => quest.cycle === 'daily' && quest.claimable);
  for (const quest of daily) {
    player.claimed.push(quest.claimKey);
    player.munny += quest.munny;
    claimed++;
  }
  currentClaims.dailyQuests = daily.length;
  const weekly = (
    await playerQuests(db, id, player, cards, date, currentClaims)
  ).filter((quest) => quest.cycle === 'weekly' && quest.claimable);
  for (const quest of weekly) {
    player.claimed.push(quest.claimKey);
    player.munny += quest.munny;
    claimed++;
  }
  for (const milestone of codexRewardStatus(player)) {
    if (!milestone.claimable) continue;
    grantCodex(player, milestone);
    claimed++;
  }
  const moogle = player.items?.mission;
  if (moogle && moogle.progress >= moogle.target) {
    await applyShopItem(db, id, player, cards, { action: 'claim-moogle' }, now);
    claimed++;
  }
  return {
    success: true,
    claimed,
    dailyBonus,
    dailyQuests: daily.length,
    munny: player.munny - before.munny,
    tickets: player.tickets - before.tickets,
    fragments: player.fragments - before.fragments,
  };
}
