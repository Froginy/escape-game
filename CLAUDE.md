@AGENTS.md

# Escape game web 360 + 3D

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
- Assets : sharp, @gltf-transform (core, functions, extensions, cli), meshoptimizer

## Architecture

```
src/app/page.tsx                 écran titre
src/app/fin/page.tsx             écran de fin (temps et classement factices, pas encore relié au jeu)
src/app/play/page.tsx            le jeu (page statique qui rend <Game/>)
src/app/actions/check-answer.ts  server action : valide une réponse → { ok, unlock }
src/components/Game.tsx          assemble viewer + HUD + inspection + modales (dynamic ssr:false)
src/components/viewer/           PanoramaViewer (PSV), EditModeOverlay (?edit=1, dev)
src/components/inspect/          InspectView (Canvas R3F), Padlock (cadenas 3D des énigmes) + models/ (registre id → composant)
src/components/ui/               Hud, Inventory, CodeModal, Timer, Leaderboard, CloseButton
public/ui/                       icônes SVG exportées de Figma (thème « Serre Botanique », tokens dans globals.css)
src/game/types.ts                vocabulaire : FLAGS, ITEM_IDS, OBJECT_IDS, PUZZLE_IDS, Condition…
src/game/scenes.ts               graphe des scènes, validé par zod au chargement
src/game/objects.ts              objets inspectables (vues caméra, distances)
src/game/puzzles.ts / items.ts   partie publique des énigmes / catalogue d'objets
src/game/store.ts                store zustand + resolvePanorama / visibleMarkers
src/game/actions.ts              exécution des actions de marqueur
src/game/assets.ts               URLs d'assets (manifeste, CDN, choix mobile/desktop)
src/game/assets-manifest.json    GÉNÉRÉ par les scripts : id logique → fichier hashé
src/server/answers.ts            réponses + flags débloqués ('server-only')
scripts/                         make-test-panos, optimize-panos, optimize-models
assets-src/                      sources brutes, ignorées par git (sauf README)
```

## État actuel : contenu de démo

Les scènes `scene-a` / `scene-b`, le coffret, la clé et le cadenas `cadenas-b` (code
`1234`) sont un **exemple** qui valide chaque brique, pas le jeu. Les garder comme
modèle tant que le vrai contenu n'existe pas, puis les remplacer (liste complète
dans le README, section « Contenu de démo »).

## Repo public : attention aux réponses

Le repo GitHub est **public**. `server-only` garde les réponses hors du bundle client,
mais `src/server/answers.ts` reste lisible par tout le monde sur GitHub. Avant
d'ajouter de vraies énigmes, sortir les réponses du code versionné (ex. variable
d'environnement Vercel `PUZZLE_ANSWERS` en JSON, lue dans `answers.ts`, avec un
`.env.local` non commité en dev). Ne jamais committer de vraie réponse.

## Conventions

- **bun uniquement** : `bun add`, `bun run`, `bunx`. Jamais npm ni yarn.
- Next.js : lire la doc embarquée `node_modules/next/dist/docs/` avant d'écrire du code Next.
  Pour PSV, R3F, drei, gsap, gltf-transform : vérifier l'API dans les `.d.ts` installés.
- **Réponses côté serveur uniquement** : jamais de réponse ni d'indice de validation dans
  `src/game/` ou `src/components/`. Tout passe par `checkAnswer` → `verifyAnswer`
  (`src/server/answers.ts`, normalisation casse/espaces/accents).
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
4. Ouvrir `/play?edit=1` (dev), cliquer aux endroits voulus : le panneau donne
   `{ yaw, pitch }` (copié automatiquement) et des snippets lien / marqueur à coller.
5. Ajouter les liens dans les deux sens (`links: [{ to, yaw, pitch }]`).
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

## Ajouter une énigme

1. Ajouter l'id dans `PUZZLE_IDS` (`types.ts`) et, si besoin, les nouveaux flags dans `FLAGS`.
2. Partie publique dans `src/game/puzzles.ts` (titre, texte, type de saisie :
   `code` = digicode, `padlock` = cadenas 3D à molettes 1-9, donc pas de 0 dans la réponse, `text`).
3. Réponse(s) acceptée(s) et flags débloqués dans `src/server/answers.ts`.
4. Marqueur `action: { type: "puzzle", puzzleId }` dans la scène, et marqueurs
   conditionnés par le flag (`visibleWhen: { flag: "..." }` / `{ notFlag: "..." }`).
