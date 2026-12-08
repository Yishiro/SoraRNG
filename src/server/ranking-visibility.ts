// Comptes exclus des classements : suspendus, ou listés par le propriétaire
// dans RANKING_HIDDEN_IDS (identifiants Discord séparés par des virgules,
// réglage du serveur, jamais écrit dans le code). Exclus partout : saison,
// drops, collections, top Munny, arène, et donc aussi des récompenses de
// classement.
import { discordId } from './auth-policy';

export function hiddenFromRankings(
  env: Record<string, string | undefined> = process.env,
): string[] {
  return [
    ...new Set(
      (env.RANKING_HIDDEN_IDS ?? '')
        .split(',')
        .map((v) => v.trim())
        .filter(discordId),
    ),
  ];
}

// Condition SQL « joueur classable ». Les identifiants sont validés (17 à 20
// chiffres) avant d'être écrits dans la requête : aucune injection possible.
export function rankable(
  alias = '',
  env: Record<string, string | undefined> = process.env,
) {
  const col = (c: string) => (alias ? `${alias}.${c}` : c);
  const ids = hiddenFromRankings(env)
    .map((id) => `'${id}'`)
    .join(',');
  return `COALESCE(${col('state')}#>>'{moderation,suspended}','false')<>'true' AND ${col('id')} <> ALL(ARRAY[${ids}]::text[])`;
}
