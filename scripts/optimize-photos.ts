/**
 * bun run optimize:photos [id…]
 *
 * Reads assets-src/photos/<id>.jpg|png (close-ups of clues, posters) and
 * writes public/photos/<id>.<hash>.webp: cropped if CROPS says so, at most
 * MAX_SIZE px on the long side, plus the WALL versions (<id>-mur) laid over
 * the panoramas. Updates src/game/assets-manifest.json.
 * With ids, only those photos are converted.
 */
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  contentHash,
  formatBytes,
  ID_PATTERN,
  ROOT,
  readManifest,
  removeStaleOutputs,
  writeManifest,
} from "./lib/assets";

const SRC_DIR = path.join(ROOT, "assets-src", "photos");
const OUT_DIR = path.join(ROOT, "public", "photos");
const MAX_SIZE = 2048;
const QUALITY = 80;

/**
 * Part of the photo to keep, as fractions of its width and height. Used to
 * zoom on the clue, and to leave out what must not be published (names
 * written on a whiteboard…).
 */
const CROPS: Record<
  string,
  { left: number; top: number; width: number; height: number }
> = {
  // "3 batteries" only: the names above it stay out.
  "indice-batteries": { left: 0.2, top: 0.545, width: 0.52, height: 0.4 },
  // The sheet, without the table around it.
  "copie-interro": { left: 0.2, top: 0.0, width: 0.46, height: 1 },
  // The text of the post only: no profile picture, name header, email
  // address nor team names.
  "post-trioux": { left: 0, top: 0.121, width: 1, height: 0.563 },
};

/**
 * Smaller, duller copies of posters laid over a wall of a panorama (marker
 * `screen`): printed paper under corridor light, not a bright screen.
 */
const WALL: Record<string, { size: number; brightness: number }> = {
  "affiche-bde": { size: 512, brightness: 0.8 },
};

async function main() {
  const only = process.argv.slice(2);
  await mkdir(OUT_DIR, { recursive: true });
  let files: string[];
  try {
    files = (await readdir(SRC_DIR)).filter((f) => /\.(jpe?g|png)$/i.test(f));
  } catch {
    console.error(`Dossier introuvable : ${path.relative(ROOT, SRC_DIR)}`);
    process.exit(1);
  }

  const manifest = await readManifest();
  for (const file of files) {
    const id = file.replace(/\.(jpe?g|png)$/i, "");
    if (only.length > 0 && !only.includes(id)) continue;
    if (!ID_PATTERN.test(id)) {
      console.error(`✗ ${file} : id invalide (a-z, 0-9, tirets)`);
      continue;
    }
    const source = path.join(SRC_DIR, file);
    let image = sharp(source).rotate();
    const { width = 0, height = 0 } = await sharp(source).rotate().metadata();
    const crop = CROPS[id];
    if (crop) {
      image = image.extract({
        left: Math.round(crop.left * width),
        top: Math.round(crop.top * height),
        width: Math.round(crop.width * width),
        height: Math.round(crop.height * height),
      });
    }
    const data = await image
      .clone()
      .resize(MAX_SIZE, MAX_SIZE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer();
    await save(manifest, id, data, (await stat(source)).size);
    const wall = WALL[id];
    if (wall) {
      const wallData = await image
        .clone()
        .resize(wall.size, wall.size, { fit: "inside" })
        .modulate({ brightness: wall.brightness, saturation: 0.92 })
        .blur(0.4)
        .webp({ quality: QUALITY })
        .toBuffer();
      await save(manifest, `${id}-mur`, wallData, (await stat(source)).size);
    }
  }
  await writeManifest(manifest);
}

async function save(
  manifest: Awaited<ReturnType<typeof readManifest>>,
  id: string,
  data: Buffer,
  before: number,
) {
  const name = `${id}.${contentHash(data)}.webp`;
  await writeFile(path.join(OUT_DIR, name), data);
  await removeStaleOutputs(OUT_DIR, id, "webp", name);
  manifest.photos[id] = `/photos/${name}`;
  console.log(`✓ ${id} : ${formatBytes(before)} → ${formatBytes(data.length)}`);
}

await main();
