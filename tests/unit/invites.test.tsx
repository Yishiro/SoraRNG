// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { findUsedInvite, type InviteUse } from '../../bot/invites';

const inv = (code: string, uses: number, maxUses = 0): InviteUse => ({
  code,
  uses,
  maxUses,
  inviterId: `owner-${code}`,
});
const map = (...list: InviteUse[]) => new Map(list.map((i) => [i.code, i]));

describe('lien d’invitation utilisé', () => {
  it('retrouve le lien dont le compteur augmente', () => {
    const used = findUsedInvite(
      map(inv('a', 3), inv('b', 1)),
      map(inv('a', 3), inv('b', 2)),
    );
    expect(used?.inviterId).toBe('owner-b');
  });
  it('un lien neuf utilisé une fois compte aussi', () => {
    expect(
      findUsedInvite(map(inv('a', 0)), map(inv('a', 0), inv('c', 1)))?.code,
    ).toBe('c');
  });
  it('un lien à usage limité qui disparaît après son dernier usage', () => {
    expect(
      findUsedInvite(map(inv('a', 2), inv('z', 0, 1)), map(inv('a', 2)))?.code,
    ).toBe('z');
  });
  it('ne devine pas en cas d’ambiguïté ou sans changement', () => {
    expect(
      findUsedInvite(
        map(inv('a', 1), inv('b', 1)),
        map(inv('a', 2), inv('b', 2)),
      ),
    ).toBeNull();
    expect(findUsedInvite(map(inv('a', 1)), map(inv('a', 1)))).toBeNull();
    expect(
      findUsedInvite(map(inv('x', 0, 1), inv('y', 0, 1)), map()),
    ).toBeNull();
    // Un lien illimité supprimé n'est pas pris pour le lien utilisé.
    expect(findUsedInvite(map(inv('a', 4)), map())).toBeNull();
  });
});
