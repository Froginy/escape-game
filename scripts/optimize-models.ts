/**
 * bun run optimize:models
 *
 * Reads assets-src/models/*.glb and writes public/models/<id>.<hash>.glb with:
 * dedup, prune, textures → WebP (max 2048×2048), Meshopt compression.
 * Updates src/game/assets-manifest.json.
 *
 * Note: Meshopt quantization may move a mesh's scale/offset onto its node.
 * Animate parts relative to their initial transform, never to absolute values
 * copied from Blender.
 */
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  meshopt,
  prune,
  textureCompress,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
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

const SRC_DIR = path.join(ROOT, "assets-src", "models");
const OUT_DIR = path.join(ROOT, "public", "models");

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  let files: string[];
  try {
    files = (await readdir(SRC_DIR)).filter((f) => /\.glb$/i.test(f));
  } catch {
    console.error(`Dossier introuvable : ${path.relative(ROOT, SRC_DIR)}`);
    process.exit(1);
  }
  if (files.length === 0) {
    console.log(
      `Aucun .glb dans ${path.relative(ROOT, SRC_DIR)}, rien à faire.`,
    );
    return;
  }

  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder });

  const manifest = await readManifest();
  let failures = 0;
  let totalBefore = 0;
  let totalAfter = 0;

  for (const file of files.sort()) {
    const id = file.replace(/\.glb$/i, "");
    if (!ID_PATTERN.test(id)) {
      console.error(`✗ ${file} : nom invalide (kebab-case attendu)`);
      failures++;
      continue;
    }

    const input = path.join(SRC_DIR, file);
    const before = (await stat(input)).size;

    const document = await io.read(input);
    await document.transform(
      dedup(),
      prune(),
      textureCompress({
        encoder: sharp,
        targetFormat: "webp",
        resize: [2048, 2048],
      }),
      meshopt({ encoder: MeshoptEncoder, level: "medium" }),
    );
    const glb = await io.writeBinary(document);

    const outName = `${id}.${contentHash(glb)}.glb`;
    await writeFile(path.join(OUT_DIR, outName), glb);
    const removed = await removeStaleOutputs(OUT_DIR, id, "glb", outName);
    manifest.models[id] = `/models/${outName}`;

    totalBefore += before;
    totalAfter += glb.length;
    const ratio = ((1 - glb.length / before) * 100).toFixed(0);
    console.log(
      `• ${file} : ${formatBytes(before)} → ${formatBytes(glb.length)} (-${ratio} %) → ${outName}${
        removed.length ? `, supprimé : ${removed.join(", ")}` : ""
      }`,
    );
  }

  await writeManifest(manifest);
  console.log(
    `Total : ${formatBytes(totalBefore)} → ${formatBytes(totalAfter)}. Manifeste mis à jour.`,
  );
  if (failures > 0) process.exit(1);
}

await main();
