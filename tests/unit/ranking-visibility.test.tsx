// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  hiddenFromRankings,
  rankable,
} from '../../src/server/ranking-visibility';

describe('comptes masqués des classements', () => {
  it('lit les identifiants Discord du réglage et ignore le reste', () => {
    const env = {
      RANKING_HIDDEN_IDS:
        ' 100000000000000001, 100000000000000002,abc,100000000000000001',
    };
    expect(hiddenFromRankings(env)).toEqual([
      '100000000000000001',
      '100000000000000002',
    ]);
    expect(hiddenFromRankings({})).toEqual([]);
  });

  it('écrit une condition SQL sûre, même avec une valeur piégée', () => {
    const sql = rankable('p', {
      RANKING_HIDDEN_IDS: "100000000000000001,1') OR ('1'='1",
    });
    expect(sql).toContain("p.id <> ALL(ARRAY['100000000000000001']::text[])");
    expect(sql).not.toContain('OR');
    expect(sql).toContain("COALESCE(p.state#>>'{moderation,suspended}'");
    expect(rankable('', {})).toContain('id <> ALL(ARRAY[]::text[])');
  });
});
