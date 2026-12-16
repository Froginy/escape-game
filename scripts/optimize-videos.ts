/**
 * bun run optimize:videos [id…]
 *
 * Reads assets-src/videos/<id>.mp4|mov (cinematics) and writes, with ffmpeg
 * (must be installed):
 * - public/videos/<id>.<hash>.mp4: 1080p H.264, for large screens;
 * - public/videos/<id>-mobile.<hash>.mp4: 720p, lighter, for phones;
 * - public/videos/<id>-poster.<hash>.webp: a still shown while it loads.
 * "faststart" puts the index first: playback starts before the end of the
 * download. Bit rates are capped to spare Vercel's bandwidth.
 * Updates src/game/assets-manifest.json.
 */
import { spawn } from "node:child_process";
import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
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

const SRC_DIR = path.join(ROOT, "assets-src", "videos");
const OUT_DIR = path.join(ROOT, "public", "videos");

const QUALITIES = [
  { suffix: "", height: 1080, crf: 26, maxrate: "3000k", audio: "128k" },
  { suffix: "-mobile", height: 720, crf: 27, maxrate: "1500k", audio: "96k" },
] as const;

function run(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", ["-v", "error", "-y", ...args], {
      stdio: ["ignore", "inherit", "inherit"],
    });
    proc.on("error", reject);
    proc.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("ffmpeg a échoué")),
    );
  });
}

async function main() {
  const only = process.argv.slice(2);
  await mkdir(OUT_DIR, { recursive: true });
  let files: string[];
  try {
    files = (await readdir(SRC_DIR)).filter((f) => /\.(mp4|mov)$/i.test(f));
  } catch {
    console.error(`Dossier introuvable : ${path.relative(ROOT, SRC_DIR)}`);
    process.exit(1);
  }
  const manifest = await readManifest();
  for (const file of files) {
    const id = file.replace(/\.(mp4|mov)$/i, "");
    if (only.length > 0 && !only.includes(id)) continue;
    if (!ID_PATTERN.test(id)) {
      console.error(`✗ ${file} : id invalide (a-z, 0-9, tirets)`);
      continue;
    }
    const source = path.join(SRC_DIR, file);
    const before = (await stat(source)).size;
    const entry = { desktop: "", mobile: "", poster: "" };
    for (const q of QUALITIES) {
      const temp = path.join(tmpdir(), `${id}${q.suffix}.mp4`);
      await run([
        "-i",
        source,
        "-vf",
        `scale=-2:${q.height}`,
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-profile:v",
        "high",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        String(q.crf),
        "-maxrate",
        q.maxrate,
        "-bufsize",
        q.maxrate.replace(/\d+/, (n) => String(Number(n) * 2)),
        "-c:a",
        "aac",
        "-b:a",
        q.audio,
        "-movflags",
        "+faststart",
        temp,
      ]);
      const data = await readFile(temp);
      await rm(temp);
      const name = `${id}${q.suffix}.${contentHash(data)}.mp4`;
      await writeFile(path.join(OUT_DIR, name), data);
      await removeStaleOutputs(OUT_DIR, `${id}${q.suffix}`, "mp4", name);
      entry[q.suffix === "" ? "desktop" : "mobile"] = `/videos/${name}`;
      console.log(
        `✓ ${id}${q.suffix} : ${formatBytes(before)} → ${formatBytes(data.length)}`,
      );
    }
    // Poster: the first second, as the player sees it before it starts.
    const frame = path.join(tmpdir(), `${id}-poster.png`);
    await run(["-ss", "0.5", "-i", source, "-frames:v", "1", frame]);
    const poster = await sharp(frame)
      .resize(1280, 1280, { fit: "inside" })
      .webp({ quality: 70 })
      .toBuffer();
    await rm(frame);
    const posterName = `${id}-poster.${contentHash(poster)}.webp`;
    await writeFile(path.join(OUT_DIR, posterName), poster);
    await removeStaleOutputs(OUT_DIR, `${id}-poster`, "webp", posterName);
    entry.poster = `/videos/${posterName}`;
    manifest.videos[id] = entry;
  }
  await writeManifest(manifest);
}

await main();
