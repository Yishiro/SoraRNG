# Passation SoraRNG

Préparée le 17 novembre 2026. Le dépôt contient l'application et ses ressources publiques, les migrations, les tests et le bot Discord. Les secrets, données de production et outils temporaires du dossier `.local` sont exclus.

## Prompt à copier dans Claude

```text
Tu reprends SoraRNG, mon jeu de collection Kingdom Hearts et son bot Discord.
Dépôt https://github.com/Yishiro/SoraRNG.git
Commence par lire CLAUDE.md, HANDOFF_CLAUDE.md et AGENTS.md, puis examine l'état Git et les sources concernées.
Conserve l'architecture et les données existantes. Travaille et communique en français.
Utilise les fichiers de configuration du code comme référence pour les règles actuelles. Plusieurs documents décrivent des états historiques.
Ne recrée pas le projet et ne réinitialise aucune donnée. Ne modifie pas les règles économiques ou les probabilités sans ma demande.
Préserve l'autorité serveur, les transactions et l'idempotence de toutes les opérations financières et des transferts.
N'affiche aucun secret. La base et les secrets du VPS ne sont pas dans GitHub.
Lis les instructions de déploiement avant toute intervention sur le serveur et vérifie son état réel.
Pour cette première prise en main, donne-moi un bref état du projet et attends ma prochaine demande de fonctionnalité.
```

## Fonctionnalités présentes

- Authentification Discord avec profil lié à l'identifiant Discord et sessions JWT de 30 jours.
- Catalogue de 150 modèles, cartes individuelles avec UUID, niveaux, éveil, finition holographique, découvertes permanentes, favoris et wishlist.
- Invocation avec cinq cartes par booster, animation d'ouverture et révélation obligatoire des cartes. Les boosters gratuits de démonstration ont été retirés du parcours public. Des constantes et rapports historiques peuvent encore les mentionner.
- Économie commune au bot et au site, bonus, banque avec intérêts de 2 % par jour, mini-jeux, dons, journal financier et protections contre le double débit.
- Marché et enchères de 24 heures, cartes séquestrées, mises réservées, remboursement lors de surenchère, livraison atomique, historique et prix moyens issus des ventes réelles.
- Notifications et réglage des messages privés, administration et journal financier staff, missions, profils publics et bannière des gros drops.
- Défis Discord toutes les 20 minutes, réponses surveillées pendant cinq minutes, premier gagnant récompensé. Configuration par commande sur le serveur.
- Derniers ajouts du 5 novembre, carnet de cinq mondes avec insignes de profil, vitrine ordonnée de cinq exemplaires et synchronisation avec `/vitrine`, échanges directs sur `/exchanges`, boosts temporaires en boutique.

## Paramètres actuels

Les références sont `src/game/config.ts`, `src/game/finance.ts` et `src/game/boosts.ts`.

| Paramètre                      | Valeur                                          |
| ------------------------------ | ----------------------------------------------- |
| Booster                        | 1 000 Munny, cinq cartes                        |
| Commun / Rare / Épique         | 90 % / 5,6 % / 2,8 %                            |
| Légendaire / Mythique / Secret | 1,2 % / 0,36 % / 0,04 %                         |
| Holographique indépendant      | 0,40 %                                          |
| Bonus horaire / quotidien      | 1 000 / 5 000 Munny                             |
| Bonus hebdomadaire / mensuel   | 5 000 / 10 000 Munny                            |
| Boost Rare                     | 1 500 Munny, Rare à 6,6 %, Commun à 89 %        |
| Boost holographique            | 1 000 Munny, holographique à 0,45 %             |
| Durée des boosts               | 30 minutes dès l'achat, un seul actif à la fois |
| Quêtes journalières            | 10 par jour (UTC), 250 à 1 000 Munny chacune    |
| Quêtes hebdomadaires           | 50 par semaine (lundi UTC), 500 à 2 000 Munny   |
| Saison mensuelle (UTC)         | Top 3 : 30 000 / 20 000 / 10 000 Munny          |
| Fusion                         | 1 doublon standard + 500 Munny × rang visé      |
| Rang de fusion                 | 10 maximum, 3 points de stats par rang          |
| Série de connexion (Paris)     | 500 → 3 000 puis 5 000 + 1 ticket, 7 jours      |
| Paliers du Codex               | 25/50/100/150 : 2k/5k/15k/50k + titre           |
| Guilde                         | Création 10 000, 20 membres, 150 boosters/sem.  |
| Récompense de guilde           | 2 000 Munny par membre (arrivé 72 h avant)      |
| Annonce                        | 500 Munny, 24 h, 3 actives maximum              |
| Booster hivernal               | 1 500, Rare 7 %, Épique 3,5 %, 1er déc.–6 janv. |

Les intérêts restent dans l'épargne. Les mises `all` utilisent le disponible et excluent l'épargne et les fonds réservés. Le catalogue JSON d'origine conserve ses métadonnées historiques, le serveur applique la configuration actuelle.

Ajouts du 17 novembre : quêtes (`src/game/quests.ts`), saisons et versement automatique du top 3 au premier accès du mois suivant (`src/server/seasons.ts`, table `SeasonSettlement`, première saison novembre 2026), fusion et statistiques PV, Attaque, Défense, Vitesse pour le futur PvP (`src/game/stats.ts`), succès sans récompense (`src/game/achievements.ts`), alertes de liste de souhaits sur le site lors d'une mise en vente, comparateur de collections sur les profils, pages Classements et Événements ouvertes avec un fil d'activité.

Ajouts du 18 novembre : série de connexion (`src/game/streak.ts`), paliers du Codex (`src/game/codex-rewards.ts`), guildes et tableau d'annonces (`src/game/community.ts`, `src/server/community.ts`, tables `Guild`, `GuildMember`, `Announcement`), boosters à thème datés (`src/game/themed-boosters.ts`, cartes du thème à renseigner dans `cardIds`).

## Carte du code

- `app/` contient les routes Next.js et API. `src/components/` contient les interfaces.
- `src/game/` contient les règles et fonctions communes. `worlds.ts`, `showcase.ts` et `boosts.ts` couvrent les derniers ajouts.
- `src/server/` contient les accès PostgreSQL et transactions. Examiner `game.ts`, `trades.ts`, `auctions.ts`, `finance.ts`, `wallet-audit.ts` et `auth.ts` selon l'intervention.
- `bot/` contient les commandes et événements Discord. `collector.ts` contient notamment la vitrine.
- `prisma/` contient schéma et migrations, `scripts/` les outils et recettes d'intégration, `tests/` les tests unitaires et navigateur.
- `card-assets.json` conserve les sources et statuts des illustrations. Les droits de nombreuses illustrations publiées à la demande du propriétaire restent non vérifiés. Aucune autorisation des ayants droit n'est attestée par cette demande.

Les mutations verrouillent le joueur et journalisent le résultat dans la même transaction. Les échanges utilisent deux confirmations et une révision d'offre. Les exemplaires sont revérifiés au transfert. Une modification de lot réinitialise les accords. Les schémas d'intégration sont temporaires et doivent être supprimés après test.

## Installation sur une nouvelle machine

Installer Git, Node.js 24, pnpm 11.25.0 et Docker avec Compose pour PostgreSQL.

```sh
git clone https://github.com/Yishiro/SoraRNG.git
cd SoraRNG
pnpm install --frozen-lockfile
pnpm env:init
pnpm db:up
pnpm db:generate
pnpm db:deploy
pnpm catalog:import
pnpm dev
```

`pnpm env:init` crée uniquement un `.env` absent et refuse d'écraser un environnement existant. Renseigner les identifiants Discord localement via un canal privé. Le callback local est `http://localhost:3000/api/auth/callback/discord`. Les noms de variables sont dans `.env.example` et `deploy/production.env.example`.

Le site, le bot et PostgreSQL sont trois processus distincts. Démarrer le bot localement avec `pnpm bot:dev` exige son token et peut interagir avec l'application Discord réelle. Vérifier la configuration avant ce lancement.

## Vérifications et preuves disponibles

La dernière recette du 5 novembre a réussi avec 91 tests unitaires, TypeScript, ESLint, Prettier, build de production et tests PostgreSQL isolés pour achats, expiration et non-cumul des boosts, vitrine et échanges. Sept tests navigateur ciblés ont passé sur l'origine publique, avec mutations UI interceptées et protections d'API réelles. Ils ne prouvent pas des transactions entre deux comptes Discord humains. Ces résultats sont historiques et doivent être actualisés après modification.

```sh
pnpm check
pnpm build
pnpm test:integration
pnpm test:auth
pnpm test:e2e
```

Les intégrations exigent un PostgreSQL de test et les permissions de création de schéma. Lire chaque script avant lancement. D'autres recettes ciblées sont disponibles dans `scripts/test-*.ts`. Les configurations publiques temporaires sous `.local` ne sont pas distribuées, la configuration Playwright versionnée sert au parcours local.

## Production et déploiement

- Origine publique connue `https://sorarng.54-37-13-70.sslip.io`.
- SSH `ubuntu@54.37.13.70`, dossier `/home/ubuntu/sorarng`. L'accès exige une clé autorisée fournie séparément. La clé du poste Windows n'est pas transférée par Git.
- Secrets conservés sur le VPS dans `.env.production` et `.env.bot` avec permissions privées.
- Compose web `compose.production.yaml`, Compose bot `compose.bot.production.yaml`. Projet Compose `sorarng`, base PostgreSQL 17 persistante, web derrière Nginx sur `127.0.0.1:3010`.
- Tags déployés le 18 novembre : web et maintenance `20261118-refonte08`, bot `20261118-bot08` (construits sur le VPS dans `releases/refonte08/`). Le bot importe désormais `src/server/play.ts` et gère `/quetes`, `/serie`, `/guilde`, `/saison` et les alertes de liste de souhaits en MP ; 30 commandes enregistrées globalement. Retour arrière : web `20261118-refonte07`, bot `20261105-worlds` (dans ce cas, repasser les alertes de liste de souhaits au statut `ignored` dans `src/server/auctions.ts`, l'ancien bot ne connaît pas ce type).
- Déployé le 19 novembre : web et maintenance `20261119-refonte09` (arène PvP asynchrone, page `/arena`, migration `20261119010000_pvp_arena` appliquée après la sauvegarde `sorarng-20261119T205437Z.dump`). Le bot reste en `20261118-bot08`. Retour arrière : web `20261118-refonte08` (les tables PvP inutilisées peuvent rester). Voir `docs/PVP_CONCEPTION.md`. Restent : duels en direct avec mise, commandes bot `/arene`, `/equipe`, `/duel-cartes`, et confirmation du seuil d'éligibilité aux récompenses mensuelles (1 combat dans le mois).
- Déployé le 28 novembre : web et maintenance `20261128-refonte10` (calendrier de l'Avent `/advent`, réservé à l'équipe tant que `advent.public` vaut `false` dans `src/game/advent.ts` ; aucune migration ; sauvegarde préalable `sorarng-20261128T221652Z.dump`). Récompenses proposées (35 000 Munny, 8 tickets, 125 fragments au total) à valider par le propriétaire avant ouverture publique. Retour arrière : web `20261119-refonte09`.
- Déployé le 29 novembre : web et maintenance `20261129-refonte11` (cadeaux de Noël immersifs : chalet dessiné en SVG/CSS, 23 cadeaux au choix à raison d'un par jour du 1er au 23 décembre, rattrapage jusqu'au 31, grand cadeau à part ouvrable dès le 24 ; toujours réservé à l'équipe ; aucune migration ; sauvegarde `sorarng-20261128T234153Z.dump`). Retour arrière : web `20261128-refonte10` (les cadeaux déjà ouverts restent valides, même format de clé `advent:2026:N`).
- Déployé le 1er décembre : web et maintenance `20261201-refonte12`, bot `20261201-bot12` (39 cartes d'hiver KH-151 à KH-189 dans un catalogue d'événement à part, `src/game/event-cards.ts`, tirées seulement par le Booster hivernal ; booster standard, taux et catalogue de 150 cartes inchangés ; Codex « /150 », paliers, succès, missions et classement limités aux cartes de base ; visuels KH Wiki en `awaiting_permission` avec demande d'affichage du propriétaire ; aucune migration ; sauvegarde `sorarng-20261201T082648Z.dump`). Retour arrière : web `20261129-refonte11`, bot `20261118-bot08` ; attention, les exemplaires KH-151 à KH-189 déjà obtenus n'auraient plus de fiche dans l'ancienne version.
- Déployé le 1er décembre (après-midi) : web et maintenance `20261201-refonte13` (chalet des cadeaux de Noël redessiné en SVG/CSS d'après la maquette du propriétaire, sans reprendre l'image elle-même : rosace, bougies, lanternes, coffres à cadenas, grand coffre du 24, animations du sapin, du feu, de la neige et des coffres ; toujours réservé à l'équipe ; aucune migration ; bot inchangé en `20261201-bot12` ; sauvegarde `sorarng-20261201T122140Z.dump`). Retour arrière : web `20261201-refonte12`. Disque du VPS à 86 % : nettoyage des anciennes images Docker à faire avec l'accord du propriétaire.
- 1er décembre, après-midi : le propriétaire a déployé lui-même `20261201-refonte14`, `-refonte15` et `-refonte16` (refonte du calendrier sur le décor peint `public/assets/advent/chalet.webp`, récompenses doublées, calendrier ouvert ; commits 0857b32 à a30dffe). Puis `20261201-refonte17` (animations du décor : sapin, feu, neige, bougies, coffres au hasard ; construite sur refonte16 après vérification que refonte16 correspondait à la branche ; aucune migration ; bot inchangé en `20261201-bot12` ; sauvegarde `sorarng-20261201T164409Z.dump`). Retour arrière : web `20261201-refonte16`. Incident : en préparant cette version, `releases/refonte14/Dockerfile.refonte14` et `releases/refonte14/src.tar` du propriétaire ont été écrasés (l'image refonte14 n'est pas touchée). Disque du VPS à 93 % (2,8 Go libres), `/var/lib/containerd` à 15 Go : nettoyage à décider avec le propriétaire.
- Déployé le 1er décembre (soir) : web et maintenance `20261201-refonte18` (récompense fixe par cadeau, ordre mélangé entre les 23 cadeaux du sapin, totaux inchangés ; aucune migration ; bot `20261201-bot12` ; sauvegarde `sorarng-20261201T165703Z.dump`). Retour arrière : web `20261201-refonte17`. Images conservées : refonte16 à refonte18, bot08 et bot12 ; disque à 72 %.
- Déployé le 1er décembre (soir) : bot `20261201-bot13` (commande `/cadeau` : ouvre un cadeau au hasard du calendrier de l'Avent parmi ceux que le joueur peut ouvrir, grand cadeau à partir du 24 ; même action serveur `advent` que le site ; 31 commandes enregistrées globalement ; site inchangé en `20261201-refonte18` ; sauvegarde `sorarng-20261201T170424Z.dump`). Retour arrière : bot `20261201-bot12` (la commande `/cadeau` resterait alors enregistrée sans réponse : relancer `bot/register.ts` avec l'ancienne image).
- Déployé le 1er décembre (soir) : web et maintenance `20261201-refonte19`, bot `20261201-bot14` (les administrateurs, pas les modérateurs, ouvrent n'importe quel cadeau fermé du calendrier sans condition de date, sur le site et avec `/cadeau` ; une seule ouverture par cadeau ; récompenses réellement créditées et journalisées ; aucune migration ; commandes Discord inchangées ; sauvegarde `sorarng-20261201T171332Z.dump`). Retour arrière : web `20261201-refonte18`, bot `20261201-bot13`.
- Déployé le 2 décembre : web et maintenance `20261202-refonte20` (affichage mobile du calendrier corrigé : scène 4:3, effets recalés, en-tête réduit, grille de cadeaux régulière ; aucune migration ; bot inchangé en `20261201-bot14` ; sauvegarde `sorarng-20261202T084912Z.dump` ; 22 joueurs). Retour arrière : web `20261201-refonte19`.
- Déployé le 8 décembre : web et maintenance `20261208-refonte21` (classement des drops normaux et hivernal sur la période du Booster hivernal, total de points barème des saisons holo x2, top 3 récompensé à la main par le propriétaire ; potions de chance = boosts en inventaire, 5 % par booster ; marché noir quotidien de 6 offres, prix validés par le propriétaire ; aucune migration, données dans `Player.state` ; bot inchangé en `20261201-bot14` ; sauvegarde `sorarng-20261208T155807Z.dump` ; 22 joueurs). Retour arrière : web `20261202-refonte20` (potions et achats du marché resteraient dans l'état des joueurs sans être affichés).
- Déployé le 8 décembre (soir) : bot `20261208-bot15` (correctif de `/don` : la clé de requête contenait un point refusé par le service financier, d'où « Identifiant de requête invalide » ; sauvegarde `sorarng-20261208T164058Z.dump`). Le site tournait alors sur `20261208-item-icons`, déployé par le propriétaire depuis son travail non commité (icônes d'objets) : non touché. Retour arrière du bot : `20261201-bot14` (les dons y échouent).
- Déployé le 8 décembre (soir) : web et maintenance `20261208-refonte22`, construite sur `20261208-item-icons` du propriétaire (icônes d'objets, désormais commitées en aa127f7) ; marché noir propre à chaque joueur (tirage jour + identifiant, recalculé par le serveur à l'achat) et affichage revu (cartes du jour séparées des fournitures, bandeau qui défile sur mobile) ; aucune migration ; bot inchangé en `20261208-bot15` ; sauvegarde `sorarng-20261208T165924Z.dump`. Retour arrière : web `20261208-item-icons` (étal commun).
- Déployé le 8 décembre (soir) : web et maintenance `20261208-refonte23`, bot `20261208-bot16` (classements « Collection hivernale » : cartes d'hiver distinctes puis holo, et « Top Munny » : poche + épargne intérêts compris ; commande `/classement` publique avec quatre listes ; 32 commandes enregistrées ; aucune migration ; sauvegarde `sorarng-20261208T171335Z.dump`). Retour arrière : web `20261208-refonte22`, bot `20261208-bot15` (relancer `bot/register.ts` avec l'ancienne image pour retirer `/classement`).
- Déployé le 10 décembre : web et maintenance `20261210-refonte24`, bot `20261210-bot17`. Comptes masqués des classements (y compris des récompenses de classement automatiques) via le réglage serveur `RANKING_HIDDEN_IDS` (2 comptes) ; commande `/verrou-vocal` (poser, retirer, liste) réservée aux identifiants de `VOICE_LOCK_OWNER_IDS` (le propriétaire), table `VoiceLock` (migration `20261210010000_voice_lock`), intention GuildVoiceStates ; le rôle du bot doit avoir « Déplacer des membres ». Les deux réglages sont transmis par `compose.production.yaml` et `compose.bot.production.yaml` (anciennes versions dans `archive/compose-20261210/`). 33 commandes ; sauvegarde `sorarng-20261210T212522Z.dump`. Retour arrière : web `20261208-refonte23`, bot `20261208-bot16` (la table `VoiceLock` peut rester).
- Déployé le 11 décembre : web et maintenance `20261211-refonte25`, bot `20261211-bot18` (travail du propriétaire : 23 objets illustrés de la boutique, commit 39f0cb3, et élixirs du Roi des cartes et du Prisme, commit 90a13c5 ; aucune migration ; 33 commandes ; sauvegarde `sorarng-20261211T193838Z.dump`, 26 tables). Retour arrière : web `20261210-refonte24`, bot `20261210-bot17` (objets et élixirs déjà achetés resteraient dans l'état des joueurs sans être utilisables).
- Déployé le 11 décembre (soir) : web et maintenance `20261211-refonte26` (panel admin : action `items.grant` pour donner objets de boutique, potions et élixirs, 1 à 100, administrateurs seulement, audit et historique joueur « Objets offerts par l'équipe » ; aucune migration ; bot inchangé en `20261211-bot18` ; sauvegarde `sorarng-20261211T195850Z.dump`). Retour arrière : web `20261211-refonte25`.
- Déployé le 11 décembre (soir) : web et maintenance `20261211-refonte27` (effets actifs affichés sur la page Boosters et pendant l'ouverture, liste figée par le serveur dans le résultat ; nouvelle page Inventaire `/inventory` : effets, potions et élixirs, objets possédés ; aucune migration ; bot inchangé en `20261211-bot18` ; sauvegarde `sorarng-20261211T202525Z.dump`). Retour arrière : web `20261211-refonte26`.
- Déployé le 11 décembre (soir) : web et maintenance `20261211-refonte28` et bot `20261211-bot19` (récompenses d'invitation Discord : `/invitations montant|voir` réservée aux administrateurs, montant par serveur de 0 à 100 000 Munny, une seule récompense par membre invité, versement transactionnel journalisé `invite.reward` ; migration `20261211020000_invite_rewards` appliquée, tables `InviteConfig` et `InviteReward` ; 34 commandes enregistrées ; intention Server Members active ; sauvegarde `sorarng-20261211T203743Z.dump`). Montant initial 0 : récompenses inactives tant qu'un administrateur ne l'a pas réglé. Retour arrière : web `20261211-refonte27`, bot `20261211-bot18` (tables nouvelles sans effet sur l'ancien code).
- Déployé le 24 décembre : bot `20261224-bot20` seul (commande `/archiver`, commit a54f03c : copie de salons textuels en message privé, administrateurs seulement ; image construite sur `20261211-bot19` avec les seuls fichiers `bot/archive.ts`, `bot/commands.ts` et `bot/index.ts`, dans `releases/bot20/` ; 35 commandes ; aucune migration ; site inchangé, constaté en `20261211-refonte31`). Retour arrière : bot `20261211-bot19`, puis supprimer la commande `/archiver` côté Discord (`bot/register.ts` ne la retire pas).
- Constat du 7 décembre : le conteneur et l'image `yishi-staff-hub` ne sont plus sur le VPS (sauvegardés puis exportés le 2 décembre vers 9 h 25 UTC depuis le compte `ubuntu`, hors de cette session) ; disque à 44 % depuis. À confirmer avec le propriétaire.
- Sauvegarde automatique chaque jour à 4 h (Paris) par `sorarng-backup.timer`, rétention de deux jours. Lancer `sudo systemctl start sorarng-backup.service` avant une migration ou une opération risquée. Les dumps antérieurs au 17 novembre sont dans `backups/archive-avant-retention/`. Docker exige `sudo` pour l'utilisateur `ubuntu`.

Le `Dockerfile` versionné permet les cibles `tools`, `production` et `discord-bot`. Construire des images portant un nouveau tag, puis mettre à jour uniquement `SORA_IMAGE_TAG` et `SORA_BOT_IMAGE_TAG` dans les fichiers privés existants. Préserver toutes les autres valeurs et garder les anciennes images pour retour arrière. Consulter `DEPLOYMENT.md` et `BOT_SETUP.md` pour les procédures détaillées.

```sh
docker compose --env-file .env.production -f compose.production.yaml up -d --no-deps app
docker compose --env-file .env.production --env-file .env.bot -f compose.bot.production.yaml up -d --no-deps bot
```

Les commandes ci-dessus supposent que les images et variables sont déjà préparées. Elles ne construisent pas les images et n'appliquent pas les migrations. Ne jamais supprimer les volumes ni lancer une réinitialisation de base. Les derniers ajouts ne nécessitent pas de nouvelle migration. Vérifier ensuite santé, routes publiques et erreurs, sans exposer de secrets ni envoyer de messages Discord de test aux membres.

## Limites de cette passation

GitHub transfère le code et les ressources publiques. Il ne transfère pas les comptes, soldes, inventaires ou historique de production, qui restent dans PostgreSQL sur le VPS. Les conversations Codex et les outils temporaires ne sont pas importés dans Claude. Ce document en fournit le contexte exploitable.

`PROGRESS.md`, `README.md`, `ARCHITECTURE.md` et les rapports JSON contiennent des états anciens, dont des taux, sessions, bonus ou commandes remplacés depuis. En cas de divergence, examiner le code actuel et les dernières sections datées de progression. L'état du serveur n'a pas été réaudité pour cette seule passation.
