// Ajoute les visuels des cartes d'événement retenus par le propriétaire
// (dossier de revue local) : WebP + miniature, et entrée dans card-assets.json.
// Le statut de droits reste « en attente d'autorisation » : aucune
// autorisation n'est inventée ; la demande d'affichage du propriétaire est
// enregistrée à part, comme pour les cartes de base.
// Usage : node scripts/add-event-card-assets.mjs <dossier de revue> <cartes.json>
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { optimizeCardImage } from './lib/card-images.mjs';

const [reviewDir, cardsFile] = process.argv.slice(2);
const sources = JSON.parse(
  await readFile(path.join(reviewDir, 'sources.json'), 'utf8'),
);
const cards = JSON.parse(await readFile(cardsFile, 'utf8'));
const manifest = JSON.parse(await readFile('card-assets.json', 'utf8'));
await mkdir('public/assets/cards/thumbnails', { recursive: true });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const now = new Date().toISOString();
let added = 0;
for (const card of cards) {
  const source = sources.find(
    (s) =>
      s.proposedCard?.name === card.name &&
      // Les précisions entre parenthèses de la revue ne font pas partie du nom.
      s.proposedCard.version.replace(/ \(.*\)$/, '') === card.version,
  );
  if (!source)
    throw new Error(
      `Visuel introuvable : ${card.id} ${card.name} (${card.version})`,
    );
  const original = await readFile(path.join(reviewDir, source.file));
  if (sha(original) !== source.sha256 && !source.localResize)
    throw new Error(`Empreinte différente : ${source.file}`);
  const { main, thumbnail } = await optimizeCardImage(original);
  await writeFile(`public/assets/cards/${card.id}.webp`, main);
  await writeFile(`public/assets/cards/thumbnails/${card.id}.webp`, thumbnail);
  const entry = {
    id: card.id,
    name: card.name,
    version: card.version,
    origin: card.origin,
    sourceUrl: source.sourceUrl,
    imageReferenceUrl: source.imageUrl,
    knownRightsHolder:
      'Disney / Square Enix et éventuels autres ayants droit ; auteur individuel non confirmé',
    rightsStatus: 'awaiting_permission',
    rightsEvidenceUrl: 'https://www.khwiki.com/KHWiki:Copyrights',
    aiStatus: 'not_verified_reference_only',
    localPath: `/assets/cards/${card.id}.webp`,
    thumbnailPath: `/assets/cards/thumbnails/${card.id}.webp`,
    validationStatus: 'reference_only_version_review_required',
    retrievedAt: source.retrievedAt,
    matchNotes:
      'Visuel choisi par le propriétaire pour le Booster hivernal 2026 ; aucune autorisation de publication établie.',
    research: {
      targetFile: source.file,
      metadata: {
        width: source.width,
        height: source.height,
        credit: source.credit,
      },
    },
    ownerPublication: {
      status: 'owner_requested_rights_unverified',
      scope: 'public_site',
      requestedAt: now,
    },
    sourceSha256: source.sha256,
    publishedFileSha256: sha(main),
  };
  const i = manifest.findIndex((a) => a.id === card.id);
  if (i >= 0) manifest[i] = entry;
  else manifest.push(entry);
  added++;
  console.log(card.id, source.file, `${Math.round(main.length / 1024)} Ko`);
}
await writeFile('card-assets.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(
  `${added} visuels ajoutés · manifeste : ${manifest.length} entrées`,
);
