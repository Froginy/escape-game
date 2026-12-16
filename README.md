# LAOBIE — escape game 360 + 3D

Escape game jouable dans le navigateur : on explore des pièces photographiées en
360° (Insta360 X3), on se déplace d'un point de vue à l'autre, et certains objets
s'inspectent en 3D (modèles glTF faits dans Blender) avec des pièces qui s'animent.

Stack : Next.js 16 · React 19 · Photo Sphere Viewer · React Three Fiber · zustand · GSAP.

## Installation

Prérequis : [bun](https://bun.sh) (le projet n'utilise ni npm ni yarn).

```bash
bun install
cp .env.example .env.local   # puis y mettre DATABASE_URL (Neon, voir ci-dessous)
bun run db:migrate           # une fois : tables des comptes et des parties
bun dev                      # http://localhost:3000
```

Le jeu démarre dans le hall de l'IUT : les panoramas sont déjà dans `public/scenes/`.

## Contenu actuel : la visite de l'IUT

On peut **se déplacer** dans l'IUT (32 points de vue, photos Insta360) : rez-de-chaussée
(`rdc-*` : hall, salle 003, couloir du studio et studio, porte vitrée, secrétariat,
bureaux, salle de pause, couloir multimédia, couloir de l'escalier, amphithéâtre) et
1er étage (`e1-*`). L'amphithéâtre a deux portes : au bout du couloir du secrétariat (en
haut) et au fond, à côté de la cage d'escalier du couloir de l'escalier.
Deux escaliers : le grand escalier part du hall (porte « Accès étage ») vers son palier,
qui donne sur le couloir du 1er étage (toilettes, salle 102) ; ce couloir passe devant la
105 et mène à son fond, où arrive l'escalier du couloir de l'escalier.
Le bout de couloir de l'autre côté des toilettes n'est pas photographié.
Le graphe est dans `src/game/scenes.ts`.

**L'énigme du coffre** : six indices donnent chacun un chiffre, noté dans le carnet de
route (ramassé dans l'amphi). Le tableau de la 105, BlocBot (Mac de la 102), l'appareil du
studio, la copie de la 003 passée au scanner de la salle de pause, l'affiche du BDE
(couloir multimédia, visible aussi de loin depuis le hall) et le post de M. Trioux (salle 002F, projeté au tableau). Ramasser le carnet ouvre un petit
tutoriel (liseré doré des objets cliquables, clic sur les chiffres, inventaire cliquable,
bouton Indice : trois indices par partie, comptés par le serveur), qu'on
rouvre depuis le carnet (« Comment ça marche ? »). Sur l'affiche et sur le post, il faut cliquer sur le chiffre dans
le gros plan pour le noter. Le QR code de la porte du local électrique (accès
secrétariat) mène au profil de F. Armenia, qui envoie vers l'emploi du temps de la vitrine
des casiers : l'ordre des cours donne l'ordre des chiffres. Le jeu ne le dit pas en clair :
la réflexion sous l'emploi du temps se précise à chaque indice trouvé, et une fois les six
chiffres notés et le coffre vu, un court dialogue rappelle qu'il reste à trouver l'ordre. Le coffre est sur la table en
bois du fond du bureau (scène `rdc-bureau-2`) ; ouvert, il contient le badge. La porte du
bureau mène devant la salle de pause. Le badge
ouvre la porte vitrée (badgeur à droite de la porte) : c'est la sortie, et la victoire
(écran de fin, accessible seulement après être vraiment sorti).

Deux lieux sont verrouillés (un cadenas remplace la flèche, une phrase dit pourquoi) :
le **studio** s'ouvre avec le badge oublié sur le petit lavabo de la cabine des
toilettes du 1er étage, le **bureau de Fatima** avec ses clés. Pour les clés : en salle
de pause, à côté du scanner, une feuille de sondage donne la boisson préférée de chacun ;
la machine à café du hall marche (18 boissons, sucre), et la boisson de Fatima fait
tomber ses clés au fond du gobelet au lieu du café. Le badge et les clés décollent de
la scène, viennent vers le joueur puis plongent dans l'inventaire (6 cases).

**Pas de personne sur les photos** : le repo est public et le jeu sera en ligne.
Une photo où quelqu'un apparaît (même les mains du photographe) n'est pas utilisée.

Les briques de jeu restent dans le code, prêtes à resservir, mais aucune scène ne les
utilise :

| Brique | Où | Montre |
| --- | --- | --- |
| Coffret posé dans un panorama | `placedObjects` + `lights` d'une scène, `src/components/viewer/pano-objects/` | objet 3D dans la photo, éclairé et ombré selon les lampes de la photo, clic → inspection |
| Coffret à tiroir, clé et double fond | `src/components/inspect/models/Coffret.tsx`, `src/game/objects.ts` | inspection 3D, pièces animées, focus caméra, ramassage, objet d'inventaire utilisé |
| Cadenas `cadenas-b` (code `1234`) | `src/game/puzzles.ts`, `src/server/answers.ts` | énigme validée côté serveur, flag débloqué |
| Flags / items | `src/game/types.ts`, `src/game/items.ts` | listes fermées |

Le mécanisme de variantes d'image (`variants` d'une scène) existe aussi, sans exemple.

## Commandes

| Commande | Rôle |
| --- | --- |
| `bun dev` | serveur de développement |
| `bun run build` / `bun run start` | build et serveur de production |
| `bun run lint` / `bun run format` | Biome (lint + format) |
| `bun run typecheck` | TypeScript sans émission |
| `bun run db:migrate` | crée ou met à jour les tables (comptes, parties chronométrées) |
| `bun run optimize:panos` | `assets-src/panos/*.jpg` → `public/scenes/*.webp` |
| `bun run optimize:models` | `assets-src/models/*.glb` → `public/models/*.glb` |
| `bun run optimize:photos` | `assets-src/photos/*.{jpg,png}` → `public/photos/*.webp` (photos de détail des indices, recadrages `CROPS`, version « au mur » `WALL` plus terne pour la plaquer dans un pano) |

Mode édition (dev uniquement) : `http://localhost:3000/play?edit=1`. Un clic dans le
panorama affiche `{ yaw, pitch }` en degrés, le copie, et propose des snippets de
lien et de marqueur à coller dans `src/game/scenes.ts`. Toujours en dev,
`/play?scene=<id>&yaw=…&pitch=…` démarre directement dans une scène.

## Pipeline d'assets

Les fichiers bruts vont dans `assets-src/` (ignoré par git, à sauvegarder ailleurs).
Les scripts produisent des fichiers **nommés par leur contenu** (`rdc-hall.1a2b3c4d.webp`)
et mettent à jour `src/game/assets-manifest.json`. Ces fichiers sont servis avec
`Cache-Control: public, max-age=31536000, immutable` : un navigateur ne les télécharge
qu'une fois, et un fichier modifié change de nom. Il faut donc committer `public/` **et**
le manifeste après chaque passage des scripts.

### Panoramas (Insta360 X3)

1. Dans **Insta360 Studio**, ouvrir la photo 360 et **corriger l'horizon**
   (stabilisation / FlowState, ou réglage manuel du niveau).
2. Exporter en **JPG équirectangulaire, pleine résolution** (ratio 2:1, ex. 11968×5984
   en mode 72 MP ou 5760×2880 en standard), sans recadrage.
3. Vérifier qu'**aucune personne** n'apparaît, puis nommer le fichier en kebab-case avec
   l'id de la scène, ex. `assets-src/panos/rdc-bureau.jpg` (variante d'état :
   `rdc-bureau-tiroir-ouvert.jpg`). Les originaux peuvent rester dans `photo/` (ignoré par git).
4. Lancer :
   ```bash
   bun run optimize:panos
   ```
   Le script vérifie le ratio 2:1, **efface le trépied** sous la caméra (voir plus bas)
   puis génère :
   - `public/scenes/<id>.<hash>.webp` : 8192×4096, qualité 82 (ordinateurs)
   - `public/scenes/<id>-mobile.<hash>.webp` : 4096×2048, qualité 80 (petits écrans,
     et GPU qui ne gèrent pas les textures de 8192 px)

   Une source plus petite que 8192 px n'est pas agrandie. Les métadonnées EXIF,
   GPS compris, sont retirées. Les anciennes versions hashées du même id sont supprimées.

#### Effacement du trépied

`scripts/lib/nadir.ts`, appliqué automatiquement, sans toucher aux fichiers sources :
le bas de la photo est reprojeté en vue plongeante (le sol y est un plan vu de face), le
trépied (pixels nettement plus sombres ou plus brillants que le sol, reliés au centre)
est repéré, puis, du meilleur au plus simple :

1. **Carrelage régénéré** (`scripts/lib/tiles.ts`) : le quadrillage est mesuré sur le sol
   visible (orientation, taille des carreaux, position des joints, teintes), et chaque
   carreau caché sous le trépied et ses ombres est redessiné avec la texture d'un vrai
   carreau propre de la bonne teinte, posé sur la grille : les joints se prolongent. Sous
   la caméra, la couture des deux objectifs décale un peu les joints : la grille est
   mesurée localement autour du trou et se déforme pour les rejoindre. Un carreau de
   référence dont un coin touche un objet (pied de WC, montant de porte) est lu en miroir
   ou remplacé par un autre à cet endroit.
2. **Copie de sol voisin**, choisie pour que les joints continuent, si le sol n'est pas un
   carrelage régulier (tapis…).
3. **Flou du sol alentour** si toute copie ramènerait un objet (sous un bureau…). Au tournage : garder un trépied fin et
sombre, sur un sol dégagé, donne le meilleur résultat. Si le résultat d'une photo ne va
pas, la forcer dans `NADIR_OVERRIDES` (`scripts/optimize-panos.ts`) puis la reconvertir
seule : `bun run optimize:panos <id>`. `"tiles-neighbors"` sert au trépied posé sur un
seuil (rangée de carreaux plus sombre entre deux montants de porte) : seuls les carreaux
sous le trépied sont refaits, copiés des voisins de même teinte.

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
