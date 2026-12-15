import sharp from "sharp";
import {
  boxBlur,
  luminance,
  pushPull,
  type Rgb,
  sampleEquirect,
  samplePlane,
} from "./raster";
import { regenerateTiles } from "./tiles";

/*
 * Removes the tripod at the bottom of an equirectangular photo.
 *
 * The tripod (hub + three legs) and its soft shadows sit within ~10° of the
 * nadir on every shot. In the equirectangular image they are smeared over the
 * whole bottom band, so the work happens in a top-down view (gnomonic
 * projection centered on the nadir). There the floor is a plane seen face-on:
 * moving a piece of floor is an exact operation.
 *
 *   1. project the bottom of the photo to a square top-down image;
 *   2. tripod mask = hub + pixels much darker / brighter than the floor,
 *      connected to the hub, dilated, holes closed;
 *   3. fill, best first:
 *      0. on a regular tiled floor, regenerate the tiles under a fixed disc
 *         around the nadir (tripod + shadows), see tiles.ts;
 *      a. a fixed disc around the nadir (tripod + its shadows) replaced by a
 *         copy of nearby floor: the offset whose surroundings match the disc's
 *         border best (on tiles: same tile phase, same tile colors), with no
 *         dark object inside; a smooth correction removes the seam;
 *      b. if no clean copy exists for the disc (clutter around), the same on
 *         the tripod mask only;
 *      c. otherwise a smooth fill (push-pull) of the tripod mask;
 *   4. write back into the photo only inside the filled area, feathered, with
 *      a touch of grain. The rest of the photo is untouched.
 */

const deg = (d: number) => (d * Math.PI) / 180;

/** Top-down view covers this angle from the nadir. */
const PLANE_ANGLE = deg(36);
const PLANE_SIZE = 2000;
/** The tripod is searched within this angle from the nadir. */
const SEARCH_ANGLE = deg(15);
/** Always replaced: tripod hub and the stitching hole right below the lens. */
const HUB_ANGLE = deg(3.5);
/** Disc regenerated on a tiled floor: tripod and its soft shadows. */
const TILES_DISC_ANGLE = deg(17);
/** Disc replaced when a clean copy exists: tripod and its soft shadows. */
const DISC_ANGLE = deg(10.5);
/** Floor reference for detection: median luminance of this ring. */
const RING = [deg(15), deg(21)] as const;
/** Tripod: darker than this fraction of the floor, or brighter (metal). */
const DARK_RATIO = 0.62;
const BRIGHT_RATIO = 1.7;
const DILATE_PX = 10;
const FEATHER_PX = 6;
/** Border band used to match and blend the copied floor. */
const BAND_PX = 22;
/** Largest copy offset searched, in top-down view pixels. */
const SEARCH_PX = 760;
/** Per-pixel matching cost cap (squared RGB distance). */
const MAX_PIXEL_COST = 3 * 45 * 45;
const DARK_PENALTY = 60000;
/** A copy is rejected above this share of dark pixels inside… */
const MAX_DARK_SHARE = 0.02;
/** …or above this mean border mismatch (squared RGB distance). */
const MAX_BAND_COST = 1600;
/** …or above this brightness gap (levels) between the copy and the border… */
const MAX_LUM_GAP = 10;
const LUM_GAP_PENALTY = 40;
/** …or if it differs too much from the non-tripod content it replaces… */
const MAX_KEEP_COST = 1500;
/** …or holds clearly more "odd" pixels (|lum − border median| > ODD_LEVELS)
 * than the border itself. */
const ODD_LEVELS = 30;
const MAX_ODD_EXCESS = 0.06;
const ODD_PENALTY = 3000;

/** Marks as masked the unmasked areas not connected to the image border. */
function fillHoles(mask: Float32Array, n: number): void {
  const outside = new Uint8Array(n * n);
  const stack: number[] = [];
  for (let i = 0; i < n; i++) {
    for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) {
      if (!mask[k] && !outside[k]) {
        outside[k] = 1;
        stack.push(k);
      }
    }
  }
  while (stack.length > 0) {
    const k = stack.pop() as number;
    const i = k % n;
    const j = (k - i) / n;
    for (const q of [
      i + 1 < n ? k + 1 : -1,
      i > 0 ? k - 1 : -1,
      j + 1 < n ? k + n : -1,
      j > 0 ? k - n : -1,
    ]) {
      if (q >= 0 && !mask[q] && !outside[q]) {
        outside[q] = 1;
        stack.push(q);
      }
    }
  }
  for (let k = 0; k < n * n; k++) if (!outside[k]) mask[k] = 1;
}

/**
 * Fills `mask` with a translated copy of the surrounding floor (see header).
 * Returns null when no clean copy exists.
 */
function fillByCopy(
  plane: Rgb,
  mask: Float32Array,
  n: number,
  /** Pixels of the hole that are real content (not tripod), if any */
  keep?: Float32Array,
): { filled: Rgb | null; stats: string } {
  let x0 = n;
  let y0 = n;
  let x1 = -1;
  let y1 = -1;
  for (let k = 0; k < n * n; k++) {
    if (!mask[k]) continue;
    const i = k % n;
    const j = (k - i) / n;
    x0 = Math.min(x0, i);
    x1 = Math.max(x1, i);
    y0 = Math.min(y0, j);
    y1 = Math.max(y1, j);
  }
  if (x1 < 0) return { filled: Float32Array.from(plane), stats: "rien" };
  const near = boxBlur(mask, n, BAND_PX);
  const band: number[] = [];
  const inside: number[] = [];
  for (let k = 0; k < n * n; k++) {
    if (mask[k]) inside.push(k);
    else if (near[k] > 0) band.push(k);
  }
  const pick = (list: number[], count: number) => {
    const step = Math.max(1, Math.floor(list.length / count));
    return list.filter((_, idx) => idx % step === 0);
  };
  const bandSample = pick(band, 2500);
  const insideSample = pick(inside, 1500);
  const keepList: number[] = [];
  if (keep) for (const k of inside) if (keep[k]) keepList.push(k);
  const keepSample = pick(keepList, 1500);
  const lumAt = (k: number) =>
    luminance(plane[k * 3], plane[k * 3 + 1], plane[k * 3 + 2]);
  // "Dark" relative to the floor right around the hole (a black mat stays a
  // valid source for a black mat).
  const bandLums = bandSample.map(lumAt).sort((a, b) => a - b);
  const localLum = bandLums[Math.floor(bandLums.length / 2)] ?? 128;
  // Same measure on the border itself: a floor with dark accent tiles around
  // the hole may legitimately have some in the copy.
  const bandOddShare =
    bandLums.filter((l) => Math.abs(l - localLum) > ODD_LEVELS).length /
    Math.max(1, bandLums.length);
  const bandMeanLum =
    bandLums.reduce((sum, l) => sum + l, 0) / Math.max(1, bandLums.length);

  const margin = BAND_PX + 1;
  const evaluate = (dx: number, dy: number) => {
    if (
      x0 - margin + dx < 0 ||
      y0 - margin + dy < 0 ||
      x1 + margin + dx >= n ||
      y1 + margin + dy >= n
    )
      return null;
    const shift = dy * n + dx;
    let cost = 0;
    for (const k of bandSample) {
      const q = k + shift;
      if (mask[q]) return null;
      let d2 = 0;
      for (let c = 0; c < 3; c++) {
        const d = plane[k * 3 + c] - plane[q * 3 + c];
        d2 += d * d;
      }
      // Capped: an object in the band must not decide alone.
      cost += Math.min(d2, MAX_PIXEL_COST);
    }
    let dark = 0;
    let odd = 0;
    let insideLum = 0;
    for (const k of insideSample) {
      const q = k + shift;
      if (mask[q]) return null;
      const l = lumAt(q);
      insideLum += l;
      if (l < localLum * DARK_RATIO) dark++;
      if (Math.abs(l - localLum) > ODD_LEVELS) odd++;
    }
    // Share of the copy unlike the floor around the hole: another tile color
    // or pattern piece (a few grout lines stay well below the limit).
    const oddShare = odd / Math.max(1, insideSample.length);
    const bandCost = cost / bandSample.length;
    const darkShare = dark / Math.max(1, insideSample.length);
    // A copy much brighter or darker than what surrounds the hole brings a
    // different tile or an object.
    const lumGap = Math.abs(
      insideLum / Math.max(1, insideSample.length) - bandMeanLum,
    );
    // Inside the hole but outside the tripod there is real content (floor,
    // soft shadows, a door frame…): a good copy resembles it.
    let keepCost = 0;
    for (const k of keepSample) {
      const q = k + shift;
      let d2 = 0;
      for (let c = 0; c < 3; c++) {
        const d = plane[k * 3 + c] - plane[q * 3 + c];
        d2 += d * d;
      }
      keepCost += Math.min(d2, MAX_PIXEL_COST);
    }
    keepCost /= Math.max(1, keepSample.length);
    return {
      bandCost,
      darkShare,
      lumGap,
      keepCost,
      oddShare,
      // Copied objects are a new artifact (strong penalty); far copies see a
      // different light (slight one).
      value:
        bandCost +
        darkShare * DARK_PENALTY +
        lumGap * LUM_GAP_PENALTY +
        keepCost * 0.5 +
        oddShare * ODD_PENALTY +
        Math.hypot(dx, dy) * 0.05,
    };
  };

  let best = { dx: 0, dy: 0, value: Number.POSITIVE_INFINITY };
  const tryOffset = (dx: number, dy: number) => {
    const r = evaluate(dx, dy);
    if (r && r.value < best.value) best = { dx, dy, value: r.value };
  };
  for (let dy = -SEARCH_PX; dy <= SEARCH_PX; dy += 6) {
    for (let dx = -SEARCH_PX; dx <= SEARCH_PX; dx += 6) tryOffset(dx, dy);
  }
  const coarse = { ...best };
  for (let dy = coarse.dy - 6; dy <= coarse.dy + 6; dy++) {
    for (let dx = coarse.dx - 6; dx <= coarse.dx + 6; dx++) tryOffset(dx, dy);
  }
  const chosen = evaluate(best.dx, best.dy);
  const stats = chosen
    ? `bord ${Math.round(chosen.bandCost)}, intérieur ${Math.round(chosen.keepCost)}, sombre ${(chosen.darkShare * 100).toFixed(1)} %, écart lum. ${chosen.lumGap.toFixed(1)}, insolite ${(chosen.oddShare * 100).toFixed(1)} %`
    : "aucune copie possible";
  if (
    !chosen ||
    chosen.darkShare > MAX_DARK_SHARE ||
    chosen.bandCost > MAX_BAND_COST ||
    chosen.lumGap > MAX_LUM_GAP ||
    chosen.keepCost > MAX_KEEP_COST ||
    chosen.oddShare > bandOddShare + MAX_ODD_EXCESS
  ) {
    return { filled: null, stats };
  }

  // Copy, plus a smooth correction: the copy/original difference measured on
  // the band, spread over the hole.
  const shift = best.dy * n + best.dx;
  const diff = new Float32Array(n * n * 3);
  const weight = new Float32Array(n * n);
  for (const k of band) {
    const q = k + shift;
    for (let c = 0; c < 3; c++) {
      diff[k * 3 + c] = plane[k * 3 + c] - plane[q * 3 + c];
    }
    weight[k] = 1;
  }
  pushPull(diff, weight, n);
  const out = Float32Array.from(plane);
  for (const k of inside) {
    const q = k + shift;
    for (let c = 0; c < 3; c++) {
      out[k * 3 + c] = plane[q * 3 + c] + diff[k * 3 + c];
    }
  }
  return { filled: out, stats };
}

/**
 * Skips the better methods for a photo where they were checked and found
 * wrong. "tiles-neighbors": under the tripod only (not the wide disc), a copy
 * of the nearest tiles as they are (a tripod on a threshold, between door
 * posts, on a row of tiles darker than the rest).
 */
export type NadirForce = "tiles-neighbors" | "disc" | "tripod" | "smooth";

export type TripodRemoval = {
  data: Buffer;
  width: number;
  height: number;
  /**
   * "tiles" (tiling regenerated, best), "disc" (copy of nearby floor, shadows
   * included), "tripod" (copy on the tripod only) or "smooth" (blur)
   */
  method: "tiles" | "disc" | "tripod" | "smooth";
  /** Match measures of the attempts, for the log */
  details: string;
};

/**
 * Returns the photo (raw RGB) with the tripod removed. `force` skips the
 * better methods for a photo where they were checked and found wrong.
 */
export async function removeTripod(
  input: string,
  { force }: { force?: NadirForce } = {},
): Promise<TripodRemoval> {
  const { data, info } = await sharp(input)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const n = PLANE_SIZE;
  const span = Math.tan(PLANE_ANGLE);

  // 1. Top-down view
  const plane = new Float32Array(n * n * 3);
  const alphaAt = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const px = ((i + 0.5) / n) * 2 * span - span;
      const py = ((j + 0.5) / n) * 2 * span - span;
      const yaw = Math.atan2(px, -py);
      const alpha = Math.atan(Math.hypot(px, py));
      const u = (yaw / (2 * Math.PI) + 0.5) * width;
      const v = (1 - alpha / Math.PI) * height;
      sampleEquirect(data, width, height, u, v, plane, (j * n + i) * 3);
      alphaAt[j * n + i] = alpha;
    }
  }

  // 2. Tripod mask
  const ringLum: number[] = [];
  for (let k = 0; k < n * n; k += 7) {
    if (alphaAt[k] >= RING[0] && alphaAt[k] <= RING[1]) {
      ringLum.push(luminance(plane[k * 3], plane[k * 3 + 1], plane[k * 3 + 2]));
    }
  }
  ringLum.sort((a, b) => a - b);
  const floorLum = ringLum[Math.floor(ringLum.length / 2)] ?? 128;
  const candidate = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) {
    const a = alphaAt[k];
    if (a < HUB_ANGLE) candidate[k] = 1;
    else if (a < SEARCH_ANGLE) {
      const l = luminance(plane[k * 3], plane[k * 3 + 1], plane[k * 3 + 2]);
      if (l < floorLum * DARK_RATIO || l > floorLum * BRIGHT_RATIO) {
        candidate[k] = 1;
      }
    }
  }
  // Keep what is connected to the hub (the legs), not dark tiles or objects.
  const connected = new Uint8Array(n * n);
  const center = Math.floor(n / 2) * n + Math.floor(n / 2);
  const stack = [center];
  connected[center] = 1;
  while (stack.length > 0) {
    const k = stack.pop() as number;
    const i = k % n;
    const j = (k - i) / n;
    for (const q of [
      i + 1 < n ? k + 1 : -1,
      i > 0 ? k - 1 : -1,
      j + 1 < n ? k + n : -1,
      j > 0 ? k - n : -1,
    ]) {
      if (q >= 0 && candidate[q] && !connected[q]) {
        connected[q] = 1;
        stack.push(q);
      }
    }
  }
  const grown = boxBlur(Float32Array.from(connected), n, DILATE_PX);
  const tripod = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) tripod[k] = grown[k] > 0 ? 1 : 0;
  fillHoles(tripod, n);

  // 3. Fill: disc, else tripod only, else smooth.
  const disc = Float32Array.from(tripod);
  for (let k = 0; k < n * n; k++) if (alphaAt[k] < DISC_ANGLE) disc[k] = 1;

  let method: TripodRemoval["method"] = "tiles";
  let region = disc;
  let details = force ? `forcé : ${force}` : "";
  let filled: Rgb | null = null;
  if (!force || force === "tiles-neighbors") {
    // Regenerated tiles look right even over a larger area: cover the soft
    // shadows of the legs too (unless forced to the tripod only).
    const wide = Float32Array.from(tripod);
    if (!force) {
      for (let k = 0; k < n * n; k++)
        if (alphaAt[k] < TILES_DISC_ANGLE) wide[k] = 1;
    }
    const tilesTry = regenerateTiles(
      plane,
      wide,
      n,
      alphaAt,
      deg(34),
      force === "tiles-neighbors",
    );
    if (tilesTry.filled) region = wide;
    details = `carrelage : ${tilesTry.stats}`;
    filled = tilesTry.filled;
  }
  if (!filled && (!force || force === "disc" || force === "tiles-neighbors")) {
    method = "disc";
    const discContent = new Float32Array(n * n);
    for (let k = 0; k < n * n; k++) {
      discContent[k] = disc[k] && !tripod[k] ? 1 : 0;
    }
    const discTry = fillByCopy(plane, disc, n, discContent);
    details += ` | disque : ${discTry.stats}`;
    filled = discTry.filled;
  }
  if (!filled && force !== "smooth") {
    method = "tripod";
    region = tripod;
    const tripodTry = fillByCopy(plane, tripod, n);
    details += ` | trépied : ${tripodTry.stats}`;
    filled = tripodTry.filled;
  }
  if (!filled) {
    method = "smooth";
    region = tripod;
    filled = Float32Array.from(plane);
    const weight = new Float32Array(n * n);
    for (let k = 0; k < n * n; k++) weight[k] = tripod[k] ? 0 : 1;
    pushPull(filled, weight, n);
  }
  const blend = boxBlur(boxBlur(region, n, FEATHER_PX), n, FEATHER_PX);

  // 4. Write back, only near the nadir
  const out = Buffer.from(data);
  let maxAlpha = 0;
  for (let k = 0; k < n * n; k++) {
    if (blend[k] > 0) maxAlpha = Math.max(maxAlpha, alphaAt[k]);
  }
  const yStart = Math.floor((1 - (maxAlpha + deg(0.5)) / Math.PI) * height);
  const fill = new Float32Array(3);
  const a = new Float32Array(1);
  let seed = 12345;
  const grain = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed / 4294967296 - 0.5) * 5; // ±2.5 levels
  };
  for (let y = yStart; y < height; y++) {
    const alpha = Math.PI * (1 - (y + 0.5) / height);
    const r = Math.tan(alpha);
    for (let x = 0; x < width; x++) {
      const yaw = ((x + 0.5) / width) * 2 * Math.PI - Math.PI;
      const fi = ((r * Math.sin(yaw) + span) / (2 * span)) * n - 0.5;
      const fj = ((-r * Math.cos(yaw) + span) / (2 * span)) * n - 0.5;
      samplePlane(blend, n, 1, fi, fj, a);
      if (a[0] <= 0.001) continue;
      samplePlane(filled, n, 3, fi, fj, fill);
      const o = (y * width + x) * 3;
      const g = grain();
      for (let c = 0; c < 3; c++) {
        const v = data[o + c] * (1 - a[0]) + (fill[c] + g) * a[0];
        out[o + c] = Math.min(255, Math.max(0, Math.round(v)));
      }
    }
  }

  return { data: out, width, height, method, details };
}
