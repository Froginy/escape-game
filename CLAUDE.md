@AGENTS.md

# LAOBIE — escape game web 360 + 3D

Escape game jouable dans le navigateur, inspiré des jeux à énigmes d'objets
mécaniques. Les pièces sont des photos 360 équirectangulaires (Insta360 X3) dans
lesquelles on se déplace de point de vue en point de vue (flèches, fondus). Certains
objets ouvrent un mode **inspection** en vraie 3D (glTF Blender) : on tourne autour
et au-dessus, jamais en dessous, et leurs pièces (tiroir, molette…) s'animent au clic.

Hébergement Vercel Hobby : rester sous ~100 Go de bande passante par mois.

## Stack

- Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript, Tailwind 4, Biome
- Vue 360 : Photo Sphere Viewer 5 (`core`, `markers-plugin`, `virtual-tour-plugin`)
- 3D : three, @react-three/fiber, @react-three/drei (`CameraControls`, `ContactShadows`, `Environment`)
- État : zustand · Animations : gsap · Validation : zod
- Comptes et chrono : Better Auth (e-mail + mot de passe) sur Postgres Neon (Vercel
  Marketplace, driver `@neondatabase/serverless` en WebSocket, port 443)
- Assets : sharp, @gltf-transform (core, functions, extensions, cli), meshoptimizer

## Architecture

```
src/app/page.tsx                 écran titre (logo LAOBIE, l'amphi qui tourne lentement en fond, CSS seul)
src/app/fin/page.tsx             écran de fin, réservé aux joueurs sortis (preuve serveur) : temps, rang, classement, logo, crédits
src/app/mentions-legales/        éditeur, hébergeur, droits, données personnelles (à tenir à jour si le jeu stocke autre chose)
src/app/connexion/page.tsx       connexion / création de compte (AuthForm, appelle /api/auth)
src/app/api/auth/[...all]/       route Better Auth (limite d'essais stockée en base)
src/proxy.ts                     /play sans cookie de session → /connexion (vraie vérif dans les actions)
src/app/play/page.tsx            le jeu (page statique qui rend <Game/>)
src/app/actions/check-answer.ts  server action : valide une réponse → { ok, unlock }
src/components/Game.tsx          assemble viewer + HUD + inspection + modales (dynamic ssr:false)
src/components/viewer/           PanoramaViewer (PSV), EditModeOverlay (?edit=1, dev)
src/components/viewer/pano-objects/  objets 3D posés dans le panorama (three.js pur, registre id → fabrique), outline.ts = liseré doré des objets cliquables
src/components/three/            code three.js partagé : env-texture (éclairage depuis le pano), wood (textures bois procédurales)
src/components/inspect/          InspectView (Canvas R3F), Padlock (cadenas 3D des énigmes) + models/ (registre id → composant)
src/components/robot/            mini-jeu « Mission Robot » (RobotGame, niveaux dans levels.ts, simulate.ts = rejeu pur, aussi côté serveur)
src/components/mac/              MacBook 3D (three.js en code) qui décolle de la photo, démarre, bureau HTML (apps, notes)
src/app/actions/claim-reward.ts  server action : rejoue les programmes du robot → chiffre d'indice « robot »
src/app/actions/reveal-clue.ts   server action : chiffre d'un indice vu (tableau, copie scannée)
src/app/actions/focus-profile.ts server action : flou de l'appareil du studio pour chaque ouverture
src/app/actions/timetable.ts     server action : ordre des cours clés de l'emploi du temps (CODE_ORDER)
src/app/actions/escape.ts        server action : badgeur de la sortie (preuve du coffre → arrêt du chrono, preuve de sortie)
src/app/actions/run.ts           server action : reprend la partie ouverte, ou la démarre après la cinématique (chrono serveur, indices déjà reçus)
src/app/actions/hint.ts          server action : bouton Indice, 3 par partie (MAX_HINTS), comptés dans game_run.hints
src/game/hints.ts                textes des indices (2 niveaux par étape, jamais de réponse) et choix selon la progression
src/server/proof.ts              preuves de progression signées (cookies httpOnly) : coffre, sortie
src/server/auth.ts, auth-options.ts  Better Auth (options partagées avec `bun run db:migrate`)
src/server/runs.ts               parties chronométrées (table game_run) et classement (`use cache`, tag leaderboard)
scripts/db-migrate.ts            crée/met à jour les tables (comptes + game_run)
src/components/ui/               Hud, Inventory, CodeModal, Timer, Leaderboard, CloseButton, Notebook (carnet), NotebookGuide (tuto du carnet, à son ramassage), OrderDialogue (carnet complet + coffre vu → « trouver l'ordre »), ClueView, DocumentView (feuille lue en gros plan)
src/components/devices/          vues plein écran d'appareils : CameraView (ouverture), ScannerView, PhoneView (QR), TimetableView, coffee/ (machine à café 3D), sons synthétisés
src/components/flight/           ItemFlight : un petit objet ramassé (badge du studio, clés) vole vers l'inventaire
src/components/three/keys.ts     trousseau de clés en code (machine à café, vol)
public/ui/                       icônes SVG exportées de Figma (thème « Serre Botanique », tokens dans globals.css)
src/game/types.ts                vocabulaire : FLAGS, ITEM_IDS, OBJECT_IDS, PUZZLE_IDS, Condition…
src/game/scenes.ts               graphe des scènes, validé par zod au chargement
src/game/objects.ts              objets inspectables (vues caméra, distances)
src/game/puzzles.ts / items.ts   partie publique des énigmes / catalogue d'objets
src/game/clues.ts                indices du carnet (titre, lieu, photo, note ; jamais le chiffre)
src/game/store.ts                store zustand + resolvePanorama / visibleMarkers
src/game/actions.ts              exécution des actions de marqueur
src/game/assets.ts               URLs d'assets (manifeste, CDN, choix mobile/desktop)
src/game/assets-manifest.json    GÉNÉRÉ par les scripts : id logique → fichier hashé
src/server/answers.ts            réponses + flags débloqués ('server-only', réponses dans PUZZLE_ANSWERS)
src/server/clues.ts              chiffres des indices (CLUE_DIGITS), env-json.ts = lecture JSON d'env validée
scripts/                         optimize-panos, optimize-models, optimize-photos (photos de détail, recadrages, logo), optimize-videos (ffmpeg : 1080p, 720p mobile, poster), make-icons (`bun run icons` : favicon, icon, apple-icon, et l'image d'aperçu des liens partagés opengraph/twitter-image : amphi + logo)
assets-src/                      sources brutes, ignorées par git (sauf README)
photo/                           photos 360 originales déposées à la main, ignorées par git
```

## État actuel : l'énigme du coffre, en cours

Les scènes sont les vraies photos de l'IUT (`rdc-*` rez-de-chaussée, `e1-*` 1er étage),
reliées pour se déplacer. La partie démarre dans l'amphi, devant le tableau
(`START_SCENE_ID`). Six chiffres ouvrent un coffre (bureau de Fatima, pas encore fait) ;
chaque indice en donne un, noté dans le **carnet de route** (ramassé sur le bureau de
l'amphi, ouvert d'un clic dans l'inventaire ; les objets de l'inventaire se cliquent). Le chiffre vient toujours du serveur
(`revealClue`, `checkAnswer` → `clue`, `claimReward`), jamais du code client. Faits :
batteries (tableau de la salle 105), robot (salle 102), ouverture (Canon 3D du studio :
le flou de l'écran suit la molette, profil donné par `focusProfile`, et le
déclenchement valide l'ouverture via `PUZZLE_ANSWERS`), interro
(copie ramassée en salle 003, scannée en salle de pause), affiche du BDE (couloir
multimédia, plaquée par-dessus une vraie affiche, aussi vue de loin depuis le hall et
« Hall, toilettes » : marqueurs `hotspot: false`, plaque seule mais cliquable), post de M. Trioux (salle 002F, porte du couloir
multimédia : la photo `post-trioux` projetée sur le panneau droit du tableau blanc de
`rdc-salle-02f`, plaque `screen` avec `opacity` < 1 ; depuis `rdc-salle-02f-porte`, la
porte ouverte cache ce panneau). Pour l'affiche et le post, le chiffre n'est noté qu'au clic **sur le
chiffre** dans le gros plan (`spot` de `clues.ts`, fractions de la photo ; `ClueView`).
L'ordre des chiffres : QR code (porte du local électrique, `rdc-acces-secretariat`) →
téléphone (`PhoneView`, profil de F. Armenia redessiné en HTML) → emploi du temps de la vitrine des casiers
(`TimetableView`, ordre servi par `timetable()` depuis `CODE_ORDER`, puis recopié dans
le carnet). Le jeu ne dit jamais en clair que l'emploi du temps donne l'ordre : la
réflexion sous la feuille se précise avec le nombre d'indices trouvés, et quand les six
sont notés **et** que le coffre a été vu (scène avec l'objet `coffre`), `OrderDialogue`
annonce qu'il reste à trouver l'ordre, une seule fois. Le coffre (`pano-objects/coffre.ts`, table en bois de `rdc-bureau-2`, même pièce que
`rdc-bureau`, derrière le bureau de Fatima) se
valide avec `finalCode()` = chiffres de `CLUE_DIGITS` dans l'ordre de `CODE_ORDER` ;
ouvert (flag `coffre-ouvert`), un clic dessus ramasse le badge (`actions.ts`), montré en
grand (`ItemView`, champ `photo` d'un item). **Sortie** : badgeur 3D
(`pano-objects/badgeuse.ts`) à droite de la porte vitrée (`rdc-porte-vitree`), action
`{ type: "exit" }`. C'est le serveur qui décide : accepter le code du coffre pose la preuve
signée `coffre` (cookie httpOnly, `src/server/proof.ts`), le badgeur (`escapeDoor`) exige
cette preuve et pose `sortie`, et `/fin` redirige vers `/` sans `sortie` (taper l'URL ne
suffit pas). Clé de signature : `GAME_SECRET` si défini, sinon dérivée des autres secrets.
L'emploi du temps reprend la maquette `photo/edt.jpeg` en HTML (l'image
elle-même n'est pas publiée : elle donne l'ordre) ; les couleurs suivent les créneaux.
**Lieux verrouillés** : un lien peut porter `locked: { until, message }` (scenes.ts) ;
tant que la condition est fausse, la flèche devient un cadenas (`/ui/lock.svg`,
`.tour-arrow--locked`) et un clic affiche `message` sans changer de pièce
(`PanoramaViewer` intercepte `setCurrentNode`). Studio (`rdc-couloir-studio` →
`rdc-studio-entree`) : item `badge-studio`, posé (pano-object `badge-studio.ts`) sur le
lavabo d'angle de `e1-toilettes-cabine`. Bureau (casiers et porte de la salle de pause →
`rdc-bureau`) : item `cles-bureau`. **Clés** : la feuille `sondage-cafe` (plaque
`screen` sur la vraie feuille de la table de `rdc-salle-pause`, gros plan
`DocumentView`, `src/game/documents.ts`) donne les boissons préférées ; la machine à café
du hall (marqueur `machine-cafe` → `devices/coffee/CoffeeMachine.tsx`, 3D en code :
panneau des 18 boissons de `drinks.ts`, LCD, niche, gobelet, sons synthétisés) envoie
l'id de la boisson à `checkAnswer("cafe")` ; la bonne (dans `PUZZLE_ANSWERS`, jamais
dans le code) pose le flag `cles-tombees` et les clés (`three/keys.ts`) tombent dans le
gobelet (petite simulation : gravité, rebonds) au lieu du café. **Vol vers
l'inventaire** (`flight/ItemFlight.tsx`, items de `FLYING_ITEMS`) : l'objet reprend sa
pose exacte dans le repère caméra (`lift()` des pano-objects, ou la caméra de la
machine), vient devant le joueur, affiche son nom, plonge dans la case libre
(`[data-inventory-slots]`), puis le ramassage s'exécute. Le coffret (inspection
et version posée dans un pano), la clé et le cadenas `cadenas-b` (code `1234`) restent
dans le code comme modèles, sans scène qui les utilise (README, « Contenu actuel »).

**Jamais de personne sur une photo utilisée** (repo public, jeu en ligne) : écarter la
prise et signaler qu'il manque ce point de vue.

Salle 102 : le PC portable ouvre le Mac (`action: { type: "minigame" }`, `MacWindow`) : le
MacBook 3D se pose sur l'écran de la photo (coins `screen.corners` projetés au clic,
`src/game/screen-origin.ts`, caméra 3D = caméra du pano), vient au centre pendant que la
salle s'assombrit, démarre la 1ʳᵉ fois (logo, son synthétisé, 2 s) puis montre son bureau ;
l'app BlocBot contient le jeu du robot. À la victoire, `claimReward` rejoue les programmes
côté serveur et le code s'ouvre dans `code.txt`. Fermer le repose sur la table. Pour une
autre énigme sur ordinateur : une nouvelle entrée `DesktopApp` (nom, icône, contenu).
Le champ `screen` d'un marqueur plaque une image sur un écran de la photo (4 coins en degrés,
haut-gauche, haut-droit, bas-droit, bas-gauche). Ces plaques ne passent pas par le plugin de
marqueurs (il les effacerait d'un coup au clic sur une flèche) : `screen-image.ts` les dessine
avec les objets 3D du pano (même fondu), 4 coins ramenés dans un même plan (perspective
exacte, sinon l'image se plie sur la diagonale) ; seul le rond (hotspot) reste un marqueur PSV.
Mesurer les coins sur la photo ; un bord vertical (affiche, feuille) a **le même yaw en haut
et en bas**.

## Repo public : attention aux réponses

Le repo GitHub est **public**. `server-only` garde les réponses hors du bundle client,
mais le code serveur reste lisible sur GitHub : les vraies réponses et chiffres sont
dans des variables d'environnement JSON (Vercel, `.env.local` non commité en dev) :
`PUZZLE_ANSWERS` (réponses acceptées par énigme, `answers.ts`), `CLUE_DIGITS`
(chiffre de chaque indice, `clues.ts`) et `CODE_ORDER` (ordre des six indices dans le
code du coffre, `clues.ts`). `.env.example` n'a que des valeurs factices.
Ne jamais committer de vraie réponse, ni le code final du coffre.

## Comptes, chrono et classement

**Cinématique d'introduction** (`IntroVideo`, vidéo `intro` de `assets-src/videos/`,
`bun run optimize:videos`) : à l'ouverture de `/play` sans partie ouverte, plein écran,
non zappable, l'amphi charge derrière ; si le navigateur refuse le son sans clic, un
bouton « Commencer » le demande. Le chrono ne démarre qu'à la fin de la vidéo
(`startRun({ create: true })`) ; recharger pendant la vidéo la relance. Une partie en
cours (rechargement) n'a pas de cinématique.

Un compte (e-mail + mot de passe, nom d'équipe affiché au classement, e-mail jamais
affiché) est obligatoire pour jouer. Le chrono est celui de la base : `startRun` à
l'ouverture du jeu reprend la partie en cours, sinon la crée à la fin de la cinématique
(recharger ne remet pas le chrono à zéro ; une partie ouverte depuis plus de 3 h est abandonnée), `escapeDoor`
l'arrête si la preuve `coffre` date de cette partie. Classement : meilleur temps par
équipe (top 10), mis en cache et rafraîchi par `updateTag` à chaque sortie.

- **Une seule base** pour dev, preview et production (Neon via Vercel) : un compte de
  test créé en local apparaît au classement en ligne. Le supprimer ensuite
  (`DELETE FROM "user" WHERE email = …`, les parties suivent en cascade).
- Le port 5432 peut être bloqué (réseau de l'école) : d'où le driver Neon en WebSocket.
- **`vercel env pull` écrase `.env.local`** avec les valeurs « Development » de Vercel,
  qui ne sont pas les vrais secrets du jeu : sauvegarder `.env.local` avant, ou
  recopier seulement `DATABASE_URL`/`DATABASE_URL_UNPOOLED`.
- Nouvelle table ou plugin Better Auth : `bun run db:migrate` (idempotent).

## Conventions

- **bun uniquement** : `bun add`, `bun run`, `bunx`. Jamais npm ni yarn.
- Next.js : lire la doc embarquée `node_modules/next/dist/docs/` avant d'écrire du code Next.
  Pour PSV, R3F, drei, gsap, gltf-transform : vérifier l'API dans les `.d.ts` installés.
- **Réponses côté serveur uniquement** : jamais de réponse ni d'indice de validation dans
  `src/game/` ou `src/components/`. Tout passe par `checkAnswer` → `verifyAnswer`
  (`src/server/answers.ts`, normalisation casse/espaces/accents).
- **Trépied** : `optimize:panos` l'efface (`scripts/lib/nadir.ts`, vue plongeante) :
  carrelage régénéré sur la grille mesurée (`scripts/lib/tiles.ts`, grille déformée
  localement pour rejoindre les vrais joints : la couture des deux objectifs les décale
  sous la caméra), sinon copie de sol voisin, sinon flou. Vérifier le résultat en
  reprojetant le nadir de la sortie (le bandeau du bas de l'équirectangulaire est
  illisible). Si une photo ressort mal : `NADIR_OVERRIDES` dans `scripts/optimize-panos.ts`
  (`"tiles-neighbors"` = sous le trépied seulement, copie des carreaux voisins de même
  teinte, pour un trépied sur un seuil entre deux montants de porte ; `"disc"` = sans
  régénération ; `"tripod"` ; `"smooth"`), puis `bun run optimize:panos <id>` pour ne
  reconvertir que cette photo.
- **Assets uniquement via les scripts** : jamais de fichier copié à la main dans
  `public/scenes` ou `public/models`. Les scripts produisent des noms hashés
  (`<id>.<hash>.webp`) servis en `Cache-Control: immutable` (cf. `next.config.ts`),
  et mettent à jour `assets-manifest.json`. Le code ne référence que des ids logiques.
- `public/sounds/` reçoit aussi `immutable` : y déposer des fichiers dont le nom change
  avec le contenu (ex. `porte.v2.mp3`, ou ajouter un script `optimize:sounds` sur le
  même modèle).
- **Pas de `next/image` pour les panoramas** : fichiers statiques servis tels quels.
- **Version de three alignée sur Photo Sphere Viewer** : `@photo-sphere-viewer/core`
  dépend de `three` en `^0.185.x` (donc `< 0.186`). Le `three` racine doit rester dans
  cette plage (`~0.185.1`), sinon bun installe une 2ᵉ copie pour PSV (+650 Ko dans le
  bundle, warning « Multiple instances of Three.js »). Ne monter three qu'avec PSV.
- **Curseurs du jeu** : `public/ui/cursors/` (flèche, main, déplacement ; 32 px + `@2x`),
  variables `--cursor-arrow`, `--cursor-pointer`, `--cursor-move` dans `globals.css`.
  `cursor-pointer` / `cursor-default` de Tailwind, les liens, PSV et les
  `style.cursor = "pointer"` posés par le code y sont ramenés ; une nouvelle règle CSS
  écrit `cursor: var(--cursor-pointer)` (ou `cursor-(--cursor-pointer)` en Tailwind).
- Les `<group>` R3F cliquables déclenchent une règle a11y de Biome (faux positif) :
  elle est désactivée pour `src/components/inspect/**` dans `biome.json`.
- PSV et l'inspection 3D sont chargés via `next/dynamic` avec `ssr: false` depuis
  `Game.tsx` (fichier client). three.js ne doit pas entrer dans le bundle initial.
- Angles de config en **degrés** (yaw ∈ ]-180, 180], pitch ∈ [-90, 90]) ; la conversion
  en radians se fait dans `PanoramaViewer`.
- **Limites caméra en inspection** (`InspectView.tsx`) : pas de pan (clic droit et
  truck désactivés), damping (`smoothTime`), polar angle ∈ [0.15, π/2 − 0.05]
  (dessus et côtés, jamais dessous), distance bornée par objet (`objects.ts → distance`).
- Pièces animées : animer **relativement** à la transform initiale (la quantization
  Meshopt peut déplacer échelle/offset sur le node).
- Flags, items, objets, énigmes : listes fermées dans `types.ts`, une faute de frappe
  casse le typecheck et la validation zod.
- Vérifier avant de dire « ça marche » : `bun run typecheck`, `bun run lint`,
  `bun run build`, et `next-devtools` (get_errors / get_compilation_issues) sur `/` et `/play`.

## Ajouter une scène

1. Exporter le pano (voir README) dans `assets-src/panos/<id>.jpg`, puis `bun run optimize:panos`.
2. Ajouter une entrée dans `RAW_SCENES` (`src/game/scenes.ts`) avec `panorama: "<id>"`.
3. Si l'orientation ne correspond pas aux vues voisines, régler `sphereCorrection.pan`
   (degrés) **avant** de placer liens et marqueurs (ils sont en coordonnées viewer).
4. Ouvrir `/play?edit=1` (dev ; `&scene=<id>&yaw=…&pitch=…` pour démarrer directement
   dans la scène), cliquer aux endroits voulus : le panneau donne
   `{ yaw, pitch }` (copié automatiquement) et des snippets lien / marqueur à coller.
5. Ajouter les liens dans les deux sens (`links: [{ to, yaw, pitch }]`), pointés sur la porte /
   le couloir. Le passage est un fondu sans rotation ; à l'arrivée on regarde à l'opposé du
   lien retour (on continue d'avancer). Si ça tombe mal (escalier tournant…), ajouter
   `arrival: { yaw, pitch }` sur le lien de départ (angles dans le pano d'arrivée).
6. Variante d'image selon l'état : `variants: [{ when: { flag: "..." }, panorama: "<id-variante>" }]`
   (la première qui matche gagne). Les voisins sont préchargés automatiquement.

## Ajouter un objet 3D inspectable

1. Blender : nommer les meshes/nodes cliquables (`tiroir`, `molette`, `cle`…), origine
   au sol, échelle en mètres, Y en haut. Export `.glb` dans `assets-src/models/<id>.glb`.
2. `bun run optimize:models` (dedup, prune, textures WebP ≤ 2048, Meshopt).
3. Ajouter l'id dans `OBJECT_IDS` (`types.ts`) et une entrée dans `OBJECTS` (`objects.ts`) :
   vue d'ensemble, vues de détail nommées, distances min/max.
4. Créer `src/components/inspect/models/<Nom>.tsx` :
   `const { nodes } = useGLTF(modelUrl("<id>"), false)` (`false` = pas de Draco, donc
   pas de décodeur téléchargé depuis un CDN ; Meshopt est décodé localement), puis
   `<primitive>` / meshes avec `onClick` sur les pièces → `gsap.to(...)` + `useGameStore`.
   Appeler `focus("<vue>")` / `resetView()` reçus en props pour les mouvements caméra.
5. L'enregistrer dans `MODELS` (`models/index.ts`) et ajouter un marqueur
   `action: { type: "inspect", objectId: "<id>" }` dans la scène.

## Poser un objet 3D dans un panorama

Pour qu'un objet inspectable soit visible dans la photo (sur une table, au sol…) et
cliquable directement, sans marqueur :

1. `/play?edit=1`, cliquer au centre de l'endroit où l'objet repose : `{ yaw, pitch }`
   (pitch négatif, sous l'horizon).
2. Dans la scène, `placedObjects: [{ objectId, label, yaw, pitch, cameraHeight, rotation?, scale? }]`.
   `cameraHeight` = hauteur de l'objectif au-dessus de la surface, en mètres : elle fixe
   la distance (`cameraHeight / tan(-pitch)`), donc la taille apparente. La mesurer à la
   prise de vue (hauteur du trépied − hauteur de la table) plutôt que l'estimer.
3. Version panorama de l'objet : une fabrique three.js dans
   `src/components/viewer/pano-objects/` (registre `PANO_OBJECTS`), qui reçoit l'état du
   jeu (`update`) pour refléter tiroirs ouverts, etc. Avec un `.glb`, la charger avec
   `GLTFLoader` + `MeshoptDecoder` sur le même fichier que l'inspection.
4. Lumières de la scène (`lights`) : une entrée par source visible sur la photo
   (plafonnier, spot, fenêtre), `{ yaw, pitch, height, intensity, size?, color? }`.
   `yaw`/`pitch` = centre de la lampe (mode édition), `height` = hauteur de la lampe
   au-dessus de l'objectif (plafond − hauteur caméra), `intensity` relative (1 = source
   principale), `size` en mètres (plus c'est grand, plus l'ombre est floue). Chaque
   source éclaire l'objet depuis sa vraie position et projette une ombre douce (VSM) sur
   un disque invisible de rayon `surfaceRadius` (le plateau). Une fenêtre lointaine et
   basse donne une ombre longue et très floue ; c'est voulu. Astuce : repérer les lampes
   en cherchant les zones saturées du JPG source (pixels ≥ 250).
5. Rendu : PSV rend en `outputColorSpace = LinearSRGB` (pixels du pano inchangés) : les
   matériaux éclairés doivent passer par `MaterialSet` (`shared.ts`), qui encode en sRGB
   dans le shader, sinon ils sortent trop sombres. Le pano sert aussi d'environment map
   (`loadEnvTexture`) pour la lumière diffuse et les reflets. Les ombres sont activées
   sur le renderer de PSV via `setCustomRenderer` (`pano-objects/index.ts`).
6. Objets cliquables : liseré doré (`outline.ts`, OutlinePass de three branché sur le
   renderer de PSV) qui respire toutes les 3 s, net au survol ; rendu direct (sans
   post-traitement) le reste du temps. L'ombre de contact (`createContactShadow`) en est
   exclue (`userData.noOutline`).
7. Changement de pièce : les objets de la pièce suivante sont créés dès que sa photo est
   chargée (`panorama-loaded`, environment map tirée de l'image déjà décodée par PSV),
   puis apparaissent en fondu **avec** la photo (tournés comme elle pendant le fondu) ;
   ceux de l'ancienne pièce disparaissent en fondu (plaques `screen` comprises). Leurs matériaux sont donc
   `transparent` dès la création (le basculer plus tard recompilerait les shaders) et
   leurs groupes ont `renderOrder = 1`, pour être dessinés après la photo qui apparaît.

## Ajouter une énigme

1. Ajouter l'id dans `PUZZLE_IDS` (`types.ts`) et, si besoin, les nouveaux flags dans `FLAGS`.
2. Partie publique dans `src/game/puzzles.ts` (titre, texte, type de saisie :
   `code` = digicode, `padlock` = cadenas 3D à molettes 1-9, donc pas de 0 dans la réponse, `text`).
3. Réponse(s) acceptée(s) et flags débloqués dans `src/server/answers.ts`.
4. Marqueur `action: { type: "puzzle", puzzleId }` dans la scène, et marqueurs
   conditionnés par le flag (`visibleWhen: { flag: "..." }` / `{ notFlag: "..." }`).
