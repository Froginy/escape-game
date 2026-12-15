/**
 * bun run optimize:panos              (all photos)
 * bun run optimize:panos rdc-hall ...  (only these ids)
 *
 * Reads assets-src/panos/*.jpg (equirectangular, 2:1) and writes to public/scenes/:
 *   <id>.<hash>.webp         8192×4096, quality 82  (desktop)
 *   <id>-mobile.<hash>.webp  4096×2048, quality 80  (small screens / limited GPUs)
 * then updates src/game/assets-manifest.json.
 *
 * Sources are never upscaled: a 5760×2880 export stays 5760 wide.
 * The tripod under the camera is removed first (scripts/lib/nadir.ts); the
 * source files themselves are never modified.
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
import { type NadirForce, removeTripod } from "./lib/nadir";

const SRC_DIR = path.join(ROOT, "assets-src", "panos");
const OUT_DIR = path.join(ROOT, "public", "scenes");

/**
 * Tripod removal overrides, decided by looking at the result (top-down view
 * of the nadir). By default: tiles regenerated, else floor copy, else blur.
 * "disc" = skip the tile regeneration (wrong tile colors), "tripod" = copy
 * floor over the tripod only (a larger area would cover something else, e.g.
 * a door frame), "smooth" = blur (copies bring a wrong piece of pattern).
 */
const NADIR_OVERRIDES: Record<string, NadirForce> = {
  "e1-entree-toilettes": "tiles-neighbors",
  "rdc-hall": "smooth",
  "rdc-porte-salle-pause": "tripod",
  "rdc-bureau": "tripod",
  "e1-salle-102": "tripod",
  // Tiles drawn over the black mat / wrong pattern / chair feet copied in:
  "rdc-porte-vitree": "disc",
  "rdc-salle-003": "disc",
  "rdc-bureau-2": "disc",
};

const VARIANTS = [
  { key: "desktop", suffix: "", width: 8192, quality: 82 },
  { key: "mobile", suffix: "-mobile", width: 4096, quality: 80 },
] as const;

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  let files: string[];
  try {
    files = (await readdir(SRC_DIR)).filter((f) => /\.jpe?g$/i.test(f));
  } catch {
    console.error(`Dossier introuvable : ${path.relative(ROOT, SRC_DIR)}`);
    process.exit(1);
  }
  if (files.length === 0) {
    console.error(`Aucun .jpg dans ${path.relative(ROOT, SRC_DIR)}`);
    process.exit(1);
  }

  const manifest = await readManifest();
  let failures = 0;

  const only = new Set(process.argv.slice(2));
  for (const file of files.sort()) {
    const id = file.replace(/\.jpe?g$/i, "");
    if (only.size > 0 && !only.has(id)) continue;
    const input = path.join(SRC_DIR, file);

    if (!ID_PATTERN.test(id) || id.endsWith("-mobile")) {
      console.error(
        `✗ ${file} : nom invalide (kebab-case attendu, sans suffixe -mobile)`,
      );
      failures++;
      continue;
    }

    const { width, height } = await sharp(input).metadata();
    if (!width || !height || Math.abs(width - height * 2) > 1) {
      console.error(
        `✗ ${file} : ${width}×${height} n'est pas un équirectangulaire 2:1`,
      );
      failures++;
      continue;
    }

    const sourceSize = (await stat(input)).size;
    console.log(`• ${file} (${width}×${height}, ${formatBytes(sourceSize)})`);

    const cleaned = await removeTripod(input, { force: NADIR_OVERRIDES[id] });
    console.log(
      `  trépied retiré (${{ tiles: "carrelage régénéré", disc: "copie de sol, ombres comprises", tripod: "copie de sol, trépied seul", smooth: "flou, zone encombrée" }[cleaned.method]})`,
    );
    const raw = {
      raw: {
        width: cleaned.width,
        height: cleaned.height,
        channels: 3 as const,
      },
    };

    const entry = { desktop: "", mobile: "" };
    for (const variant of VARIANTS) {
      const targetWidth = Math.min(variant.width, width);
      if (targetWidth < variant.width) {
        console.warn(
          `  ⚠ source plus petite que ${variant.width}px : ${variant.key} reste à ${targetWidth}px`,
        );
      }
      const buffer = await sharp(cleaned.data, raw)
        .resize({
          width: targetWidth,
          height: targetWidth / 2,
          fit: "fill",
          kernel: "lanczos3",
        })
        .webp({ quality: variant.quality, effort: 5, smartSubsample: true })
        .toBuffer();

      const basename = `${id}${variant.suffix}`;
      const outName = `${basename}.${contentHash(buffer)}.webp`;
      await writeFile(path.join(OUT_DIR, outName), buffer);
      const removed = await removeStaleOutputs(
        OUT_DIR,
        basename,
        "webp",
        outName,
      );
      entry[variant.key] = `/scenes/${outName}`;
      console.log(
        `  → ${outName} (${targetWidth}×${targetWidth / 2}, ${formatBytes(buffer.length)})${
          removed.length ? `, supprimé : ${removed.join(", ")}` : ""
        }`,
      );
    }
    manifest.panos[id] = entry;
  }

  await writeManifest(manifest);
  console.log("Manifeste mis à jour : src/game/assets-manifest.json");
  if (failures > 0) process.exit(1);
}

await main();
