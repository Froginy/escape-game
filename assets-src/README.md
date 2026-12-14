# assets-src/

Fichiers bruts, **non versionnés** (seul ce README l'est). Ils ne sont jamais
servis : seuls les fichiers générés dans `public/` sont déployés.

```
assets-src/
  panos/    <id>.jpg   équirectangulaires 2:1 (export Insta360 Studio)
  models/   <id>.glb   exports Blender
```

- Le nom du fichier (sans extension) devient l'id logique utilisé dans
  `src/game/scenes.ts` / `src/game/objects.ts`. Format kebab-case :
  `bureau`, `bureau-tiroir-ouvert`, `coffret-ancien`.
- Un pano ne doit pas se terminer par `-mobile` (suffixe réservé).
- Après ajout ou modification : `bun run optimize:panos` / `bun run optimize:models`,
  puis committer `public/` **et** `src/game/assets-manifest.json`.

Pense à sauvegarder ce dossier ailleurs (disque, cloud) : il n'est pas dans git.
