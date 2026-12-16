/**
 * Shared helpers for the asset pipeline scripts.
 *
 * Output files are content-addressed (`<id>.<hash>.<ext>`) so they can be served
 * with `Cache-Control: immutable`. The mapping from logical id to hashed path is
 * written to `src/game/assets-manifest.json`, which the game reads at build time.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const MANIFEST_PATH = path.join(
  ROOT,
  "src",
  "game",
  "assets-manifest.json",
);

export type PanoEntry = {
  /** Path under /public, e.g. "/scenes/rdc-hall.3f9a1c2e.webp" */
  desktop: string;
  mobile: string;
};

export type AssetManifest = {
  panos: Record<string, PanoEntry>;
  models: Record<string, string>;
  /** Close-up photos (clues): id → path under /public */
  photos: Record<string, string>;
  /** Videos (cinematics): two qualities and a still shown while loading */
  videos: Record<string, VideoEntry>;
};

export type VideoEntry = { desktop: string; mobile: string; poster: string };

/** Ids are used as file names and config keys: keep them boring. */
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function contentHash(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex").slice(0, 8);
}

export async function readManifest(): Promise<AssetManifest> {
  try {
    const raw = await readFile(MANIFEST_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<AssetManifest>;
    return {
      panos: parsed.panos ?? {},
      models: parsed.models ?? {},
      photos: parsed.photos ?? {},
      videos: parsed.videos ?? {},
    };
  } catch {
    return { panos: {}, models: {}, photos: {}, videos: {} };
  }
}

export async function writeManifest(manifest: AssetManifest): Promise<void> {
  const sorted: AssetManifest = {
    panos: Object.fromEntries(
      Object.entries(manifest.panos).sort(([a], [b]) => a.localeCompare(b)),
    ),
    models: Object.fromEntries(
      Object.entries(manifest.models).sort(([a], [b]) => a.localeCompare(b)),
    ),
    photos: Object.fromEntries(
      Object.entries(manifest.photos).sort(([a], [b]) => a.localeCompare(b)),
    ),
    videos: Object.fromEntries(
      Object.entries(manifest.videos).sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
  await mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
  await writeFile(MANIFEST_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Removes previous hashed outputs of `basename` (e.g. "rdc-hall" or "rdc-hall-mobile")
 * from `dir`, except the file just written. Only touches files of that exact
 * basename, so assets whose source is absent on this machine are left alone.
 */
export async function removeStaleOutputs(
  dir: string,
  basename: string,
  ext: string,
  keep: string,
): Promise<string[]> {
  const pattern = new RegExp(
    `^${escapeRegExp(basename)}\\.[0-9a-f]{8}\\.${escapeRegExp(ext)}$`,
  );
  const removed: string[] = [];
  for (const file of await readdir(dir)) {
    if (pattern.test(file) && file !== keep) {
      await rm(path.join(dir, file));
      removed.push(file);
    }
  }
  return removed;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(2)} Mo`;
}
