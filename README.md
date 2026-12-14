# Escape Game 360 + 3D

Escape game jouable dans le navigateur : on explore des pièces photographiées en
360° (Insta360 X3), on se déplace d'un point de vue à l'autre, et certains objets
s'inspectent en 3D (modèles glTF faits dans Blender) avec des pièces qui s'animent.

Stack : Next.js 16 · React 19 · Photo Sphere Viewer · React Three Fiber · zustand · GSAP.

## Installation

Prérequis : [bun](https://bun.sh) (le projet n'utilise ni npm ni yarn).

```bash
bun install
cp .env.example .env.local   # optionnel
bun dev                      # http://localhost:3000
```

La démo (2 scènes, un coffret à tiroir, un cadenas à code `1234`) fonctionne
directement : ses panoramas de test sont déjà dans `public/scenes/`.

## Contenu de démo (exemple à remplacer)

Le contenu actuel n'est **pas** le jeu : c'est un exemple minimal qui valide chaque
brique et sert de modèle pour écrire le vrai contenu.

| Élément de démo | Où | Montre |
| --- | --- | --- |
| Scènes `scene-a`, `scene-b` | `src/game/scenes.ts`, `public/scenes/scene-*.webp` | navigation, variantes d'image, marqueurs conditionnels |
| Pano `scene-a-tiroir-ouvert` | idem | variante d'image selon un flag |
| Coffret à tiroir + clé | `src/components/inspect/models/Coffret.tsx`, `src/game/objects.ts` | inspection 3D, pièces animées, focus caméra, ramassage |
| Cadenas `cadenas-b` (code `1234`) | `src/game/puzzles.ts`, `src/server/answers.ts` | énigme validée côté serveur, flag débloqué |
| Flags / items de démo | `src/game/types.ts`, `src/game/items.ts` | listes fermées |
| Générateur de panos de test | `scripts/make-test-panos.ts` | panos synthétiques sans photo |

Quand le vrai contenu arrive : remplacer ces entrées, supprimer les fichiers
`public/scenes/scene-*` puis relancer `bun run optimize:panos` (le manifeste est
réécrit), et retirer `make:test-panos` si plus utile.

## Commandes

| Commande | Rôle |
| --- | --- |
| `bun dev` | serveur de développement |
| `bun run build` / `bun run start` | build et serveur de production |
| `bun run lint` / `bun run format` | Biome (lint + format) |
| `bun run typecheck` | TypeScript sans émission |
| `bun run optimize:panos` | `assets-src/panos/*.jpg` → `public/scenes/*.webp` |
| `bun run optimize:models` | `assets-src/models/*.glb` → `public/models/*.glb` |
| `bun run make:test-panos` | régénère les panoramas de test de la démo dans `assets-src/panos/` |

Mode édition (dev uniquement) : `http://localhost:3000/play?edit=1`. Un clic dans le
panorama affiche `{ yaw, pitch }` en degrés, le copie, et propose des snippets de
lien et de marqueur à coller dans `src/game/scenes.ts`.

## Pipeline d'assets

Les fichiers bruts vont dans `assets-src/` (ignoré par git, à sauvegarder ailleurs).
Les scripts produisent des fichiers **nommés par leur contenu** (`scene-a.552c2ca4.webp`)
et mettent à jour `src/game/assets-manifest.json`. Ces fichiers sont servis avec
`Cache-Control: public, max-age=31536000, immutable` : un navigateur ne les télécharge
qu'une fois, et un fichier modifié change de nom. Il faut donc committer `public/` **et**
le manifeste après chaque passage des scripts.

### Panoramas (Insta360 X3)

1. Dans **Insta360 Studio**, ouvrir la photo 360 et **corriger l'horizon**
   (stabilisation / FlowState, ou réglage manuel du niveau).
2. Exporter en **JPG équirectangulaire, pleine résolution** (ratio 2:1, ex. 11968×5984
   en mode 72 MP ou 5760×2880 en standard), sans recadrage.
3. Nommer le fichier en kebab-case avec l'id de la scène, ex. `assets-src/panos/bureau.jpg`
   (variante d'état : `bureau-tiroir-ouvert.jpg`).
4. Lancer :
   ```bash
   bun run optimize:panos
   ```
   Le script vérifie le ratio 2:1 puis génère :
   - `public/scenes/<id>.<hash>.webp` : 8192×4096, qualité 82 (ordinateurs)
   - `public/scenes/<id>-mobile.<hash>.webp` : 4096×2048, qualité 80 (petits écrans,
     et GPU qui ne gèrent pas les textures de 8192 px)

   Une source plus petite que 8192 px n'est pas agrandie. Les métadonnées EXIF,
   GPS compris, sont retirées. Les anciennes versions hashées du même id sont supprimées.

### Modèles 3D (Blender)

1. Nommer dans Blender les pièces cliquables (`tiroir`, `molette`…), Y en haut,
   échelle en mètres, origine posée au sol.
2. Exporter en `.glb` dans `assets-src/models/<id>.glb`.
3. Lancer :
   ```bash
   bun run optimize:models
   ```
   Le script applique dedup, prune, textures en WebP (2048 px max) et compression
   Meshopt, puis affiche la taille avant/après pour chaque modèle.

### CDN externe (plus tard)

Si la bande passante Vercel devient un problème, il suffit de copier `public/scenes`,
`public/models` et `public/sounds` vers un bucket (ex. Cloudflare R2) et de définir
`NEXT_PUBLIC_ASSETS_BASE_URL` (variable lue au build). Le bucket doit renvoyer les
en-têtes CORS (`Access-Control-Allow-Origin`), car les panoramas sont chargés comme
textures WebGL, et le même `Cache-Control: immutable`.

## Contribuer au contenu

Voir `CLAUDE.md` : ajout d'une scène, d'un objet 3D, d'une énigme, et conventions.
