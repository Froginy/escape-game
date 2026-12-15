import { boxBlur, luminance, pushPull, type Rgb, samplePlane } from "./raster";

/*
 * Regenerates a tiled floor under a hole (the tripod), in the top-down view
 * where the floor is a plane seen face-on, so tiles form a regular lattice:
 *
 *   1. measure the lattice on the visible floor around the hole: grout lines
 *      are thin dark lines; projecting their darkness on an axis gives sharp
 *      periodic peaks only when the axis is aligned with the tiles. This gives
 *      the orientation, the tile size along each axis and the grout positions;
 *   2. sort the clean, fully visible tiles into a few colors (light, dark…);
 *   3. give each hidden tile a color: its own if enough of it is visible,
 *      otherwise the most common one among its neighbors (keeps patterns);
 *   4. paint each hidden tile with the texture of a real clean tile of that
 *      color, placed on the lattice (grout lines continue by construction),
 *      then correct the lighting smoothly from the hole's border.
 *
 * Returns null when the floor is not a regular tiling (carpet, clutter) or
 * when the result does not match the border: the caller falls back.
 */

const MIN_PERIOD = 110; // px, in the top-down view (≈ 10 cm tiles)
const MAX_PERIOD = 720;
/** Grout darkness is measured against a local mean of this radius (px). */
const GROUT_RADIUS = 10;
/** Normalized autocorrelation at the tile size, below which: not a tiling. */
const MIN_PERIODICITY = 0.2;
/** Tile interior, excluding grout: this fraction of the tile on each side. */
const INTERIOR = 0.18;
/** A tile keeps its own color when at least this share of it is visible. */
const OWN_COLOR_SHARE = 0.7;
/** …or this much, when its color matches a shade closely. */
const PARTIAL_COLOR_SHARE = 0.1;
/** Reference tiles: pixels this far from the tile mean are specks… */
const SPECK_LEVELS = 38;
/** …or pixels of another hue (RGB distance once brightness is removed). */
const HUE_LEVELS = 8;
/** …and a reference may have at most this share of them. */
const MAX_SPECK_SHARE = 0.002;
/** Two tile colors closer than this (RGB distance) are the same color. */
const COLOR_MERGE = 24;
/** Below this many textured clean tiles, smooth ones are accepted too. */
const MIN_TEXTURED = 6;
/** A tile color must cover at least this share of the clean tiles. */
const MIN_COLOR_SHARE = 0.1;
/** …unless it is this far (RGB distance) from the others: a real color. */
const SHADE_DISTANCE = 48;
/** Same-hue colors closer than this (luminance) are one tile in shadow. */
const SHADE_MERGE_LEVELS = 16;
/** Grout positions are refined on grout samples within this radius (px)… */
const LOCAL_PHASE_RADIUS = 680;
/** …by up to this shift (px). */
const PHASE_SEARCH = 12;
/** Local grout offsets: grid step and measuring radius (px)… */
const WARP_CELL = 40;
const WARP_RADIUS = 170;
/** …largest offset searched (px)… */
const WARP_SEARCH = 30;
/** …and evidence needed: grout darkness total, peak over the mean score. */
const WARP_MIN_EVIDENCE = 4000;
const WARP_CONTRAST = 2;
/** …and agreement with the neighbors' median (px). */
const WARP_OUTLIER = 6;
/** Neighbor copy: tiles searched up to this many tiles away. */
const NEIGHBOR_REACH = 3;
/** …preferring tiles whose shade is within this many levels. */
const SHADE_LEVELS = 12;
/** Lighting correction ignores this fraction of the tile along each joint. */
const GROUT_MARGIN = 0.1;
/** Border pixels this much darker than usual are shadows: not used for light. */
const SHADOW_LEVELS = 10;
/** Band (px) around the hole used to check and blend the result. */
const BAND_PX = 22;
const MAX_PIXEL_COST = 3 * 45 * 45;
/** Mean border mismatch above which the regenerated tiles are rejected. */
const MAX_BAND_COST = 1300;

type Lattice = {
  cos: number;
  sin: number;
  period: [number, number];
  phase: [number, number];
  periodicity: number;
};

/** High-pass: value minus its local mean (keeps peaks, drops the envelope). */
function highPass(profile: Float64Array, radius: number): Float64Array {
  const out = new Float64Array(profile.length);
  let s = 0;
  for (let i = 0; i < Math.min(profile.length, radius + 1); i++)
    s += profile[i];
  let count = Math.min(profile.length, radius + 1);
  for (let i = 0; i < profile.length; i++) {
    out[i] = profile[i] - s / count;
    const add = i + radius + 1;
    const drop = i - radius;
    if (add < profile.length) {
      s += profile[add];
      count++;
    }
    if (drop >= 0) {
      s -= profile[drop];
      count--;
    }
  }
  return out;
}

function autocorrelation(signal: Float64Array, lag: number): number {
  const whole = Math.floor(lag);
  const frac = lag - whole;
  let sum = 0;
  for (let i = 0; i + whole + 1 < signal.length; i++) {
    const shifted =
      signal[i + whole] * (1 - frac) + signal[i + whole + 1] * frac;
    sum += signal[i] * shifted;
  }
  return sum;
}

/** Measures the tile lattice from grout darkness samples (x, y, weight). */
function measureLattice(
  xs: Float32Array,
  ys: Float32Array,
  ws: Float32Array,
  n: number,
): Lattice | null {
  const size = 2 * n + 1;
  const project = (c: number, s: number, axis: 0 | 1) => {
    const profile = new Float64Array(size);
    for (let k = 0; k < xs.length; k++) {
      const u = axis === 0 ? xs[k] * c + ys[k] * s : -xs[k] * s + ys[k] * c;
      profile[Math.round(u) + n] += ws[k];
    }
    // Light smoothing: rounding to whole pixels must not create a comb.
    const smooth = new Float64Array(size);
    for (let i = 1; i < size - 1; i++) {
      smooth[i] = (profile[i - 1] + 2 * profile[i] + profile[i + 1]) / 4;
    }
    return highPass(smooth, 8);
  };
  const energy = (p: Float64Array) => {
    let e = 0;
    for (const v of p) e += v * v;
    return e;
  };
  const score = (theta: number) => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return energy(project(c, s, 0)) + energy(project(c, s, 1));
  };

  // Orientation: squares repeat every 90°.
  let best = { theta: 0, value: -1 };
  for (let d = 0; d < 90; d += 0.5) {
    const theta = (d * Math.PI) / 180;
    const value = score(theta);
    if (value > best.value) best = { theta, value };
  }
  const coarse = best.theta;
  for (let d = -0.5; d <= 0.5; d += 0.05) {
    const theta = coarse + (d * Math.PI) / 180;
    const value = score(theta);
    if (value > best.value) best = { theta, value };
  }
  const c = Math.cos(best.theta);
  const s = Math.sin(best.theta);

  const period: [number, number] = [0, 0];
  const phase: [number, number] = [0, 0];
  let periodicity = 1;
  for (const axis of [0, 1] as const) {
    const profile = project(c, s, axis);
    const zero = autocorrelation(profile, 0);
    if (zero <= 0) return null;
    // Tile size: strongest autocorrelation lag, refined to 0.1 px.
    let lag = { at: 0, value: Number.NEGATIVE_INFINITY };
    for (let l = MIN_PERIOD; l <= MAX_PERIOD; l++) {
      const value = autocorrelation(profile, l);
      if (value > lag.value) lag = { at: l, value };
    }
    for (let l = lag.at - 1; l <= lag.at + 1; l += 0.1) {
      const value = autocorrelation(profile, l);
      if (value > lag.value) lag = { at: l, value };
    }
    // A multiple of the true size can win on a noisy profile: prefer the
    // smallest lag that is nearly as strong.
    for (const divisor of [3, 2]) {
      const guess = lag.at / divisor;
      if (guess * 0.92 < MIN_PERIOD) continue;
      let sub = { at: guess, value: Number.NEGATIVE_INFINITY };
      for (let l = guess * 0.92; l <= guess * 1.08; l += 0.25) {
        const value = autocorrelation(profile, l);
        if (value > sub.value) sub = { at: l, value };
      }
      if (sub.value > lag.value * 0.6) {
        lag = sub;
        break;
      }
    }
    period[axis] = lag.at;
    periodicity = Math.min(periodicity, lag.value / zero);
    // Grout position: fold the profile on one tile and take the peak.
    const bins = Math.round(lag.at);
    const folded = new Float64Array(bins);
    for (let i = 0; i < profile.length; i++) {
      const u = i - n;
      const b = Math.floor(
        (((u % lag.at) + lag.at) % lag.at) * (bins / lag.at),
      );
      folded[Math.min(bins - 1, b)] += profile[i];
    }
    let peak = 0;
    for (let b = 1; b < bins; b++) if (folded[b] > folded[peak]) peak = b;
    phase[axis] = (peak + 0.5) * (lag.at / bins);
  }
  if (periodicity < MIN_PERIODICITY) return null;
  return { cos: c, sin: s, period, phase, periodicity };
}

type Cell = {
  iu: number;
  iv: number;
  pixels: number;
  interior: number;
  known: number;
  masked: number;
  sum: [number, number, number];
  sumLum2: number;
  maxAlpha: number;
  /** Visible pixels off the joints, interior or not (near the hole too). */
  seen: number;
  seenSum: [number, number, number];
};

export function regenerateTiles(
  plane: Rgb,
  mask: Float32Array,
  n: number,
  alphaAt: Float32Array,
  /** Floor seen within this angle from the nadir is used (rad). */
  maxAlpha: number,
  /**
   * Copy the nearest clean tiles as they are (their shade included) instead
   * of tiles of the hidden tile's color: for a floor whose tiles are shaded
   * differently by place (a darker row under a door), with a small hole.
   */
  neighbors = false,
): { filled: Rgb | null; stats: string } {
  const half = n / 2;
  const lum = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) {
    lum[k] = luminance(plane[k * 3], plane[k * 3 + 1], plane[k * 3 + 2]);
  }

  // 1. Lattice, from grout darkness on the visible floor around the hole.
  const local = boxBlur(lum, n, GROUT_RADIUS);
  const near = boxBlur(mask, n, BAND_PX);
  const xs: number[] = [];
  const ys: number[] = [];
  const ws: number[] = [];
  // Pseudo-random quarter of the pixels: a regular stride would itself be a
  // periodic pattern (every other bin empty) and win the orientation search.
  let seed = 987654321;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      if (seed >>> 30 !== 0) continue;
      const k = j * n + i;
      if (near[k] > 0 || alphaAt[k] > maxAlpha) continue;
      const g = local[k] - lum[k];
      if (g <= 0) continue;
      xs.push(i - half);
      ys.push(j - half);
      ws.push(Math.min(g, 40));
    }
  }
  const lattice = measureLattice(
    Float32Array.from(xs),
    Float32Array.from(ys),
    Float32Array.from(ws),
    n,
  );
  if (!lattice) return { filled: null, stats: "pas de carrelage régulier" };
  const { cos: c, sin: s, period, phase } = lattice;
  // Grout positions refined on the floor right around the hole: the photo is
  // not perfectly regular over the whole view, and joints must meet here.
  {
    const ring: number[] = [];
    for (let k = 0; k < xs.length; k++) {
      const r = Math.hypot(xs[k], ys[k]);
      if (r < LOCAL_PHASE_RADIUS) ring.push(k);
    }
    for (const axis of [0, 1] as const) {
      const p = period[axis];
      let best = { shift: 0, value: Number.NEGATIVE_INFINITY };
      for (let shift = -PHASE_SEARCH; shift <= PHASE_SEARCH; shift += 0.25) {
        let value = 0;
        for (const k of ring) {
          const u = axis === 0 ? xs[k] * c + ys[k] * s : -xs[k] * s + ys[k] * c;
          // Distance to the nearest grout line, as a narrow peak.
          const f = (((u - phase[axis] - shift) % p) + p) % p;
          const d = Math.min(f, p - f);
          value += ws[k] * Math.exp(-(d * d) / 8);
        }
        if (value > best.value) best = { shift, value };
      }
      phase[axis] += best.shift;
    }
  }
  const latticeStats = `carreaux ${period[0].toFixed(0)}×${period[1].toFixed(0)} px, angle ${((Math.atan2(s, c) * 180) / Math.PI).toFixed(1)}°, régularité ${lattice.periodicity.toFixed(2)}`;

  // Local grout offsets: the joints are not an exact lattice under the
  // camera (the two lenses are stitched there, a few centimetres of
  // parallax), so a perfect lattice would miss the visible joints at the
  // hole's border. Measured around each node of a coarse grid, then spread
  // smoothly into the hole: the new tiles bend to meet the real joints.
  const warpCells = Math.ceil(n / WARP_CELL);
  const warp = new Float32Array(warpCells * warpCells * 3);
  const warpWeight = new Float32Array(warpCells * warpCells);
  {
    const buckets: number[][] = Array.from(
      { length: warpCells * warpCells },
      () => [],
    );
    for (let k = 0; k < xs.length; k++) {
      const bi = Math.min(
        warpCells - 1,
        Math.floor((xs[k] + half) / WARP_CELL),
      );
      const bj = Math.min(
        warpCells - 1,
        Math.floor((ys[k] + half) / WARP_CELL),
      );
      buckets[bj * warpCells + bi].push(k);
    }
    const reach = Math.ceil(WARP_RADIUS / WARP_CELL);
    for (let bj = 0; bj < warpCells; bj++) {
      for (let bi = 0; bi < warpCells; bi++) {
        const cx = (bi + 0.5) * WARP_CELL - half;
        const cy = (bj + 0.5) * WARP_CELL - half;
        const shifts = [0, 0];
        let confident = true;
        for (const axis of [0, 1] as const) {
          const p = period[axis];
          const bins = Math.ceil(p);
          const folded = new Float64Array(bins);
          let total = 0;
          for (let dj = -reach; dj <= reach; dj++) {
            for (let di = -reach; di <= reach; di++) {
              const qi = bi + di;
              const qj = bj + dj;
              if (qi < 0 || qj < 0 || qi >= warpCells || qj >= warpCells)
                continue;
              for (const k of buckets[qj * warpCells + qi]) {
                if (Math.hypot(xs[k] - cx, ys[k] - cy) > WARP_RADIUS) continue;
                const u =
                  axis === 0 ? xs[k] * c + ys[k] * s : -xs[k] * s + ys[k] * c;
                const f = (((u - phase[axis]) % p) + p) % p;
                folded[Math.min(bins - 1, Math.floor(f))] += ws[k];
                total += ws[k];
              }
            }
          }
          if (total < WARP_MIN_EVIDENCE) {
            confident = false;
            break;
          }
          // Grout seen at offset `shift` from the lattice: narrow peak there.
          const scoreAt = (shift: number) => {
            let value = 0;
            for (let d = -4; d <= 4; d++) {
              const b = (((Math.round(shift) + d) % bins) + bins) % bins;
              value += folded[b] * (1 - Math.abs(d) / 5);
            }
            return value;
          };
          let mean = 0;
          for (let b = 0; b < bins; b++) mean += scoreAt(b);
          mean /= bins;
          let best = { shift: 0, value: Number.NEGATIVE_INFINITY };
          for (let shift = -WARP_SEARCH; shift <= WARP_SEARCH; shift++) {
            const value = scoreAt(shift);
            if (value > best.value) best = { shift, value };
          }
          if (best.value < mean * WARP_CONTRAST) {
            confident = false;
            break;
          }
          shifts[axis] = best.shift;
        }
        if (!confident) continue;
        const o = bj * warpCells + bi;
        warp[o * 3] = shifts[0];
        warp[o * 3 + 1] = shifts[1];
        warpWeight[o] = 1;
      }
    }
    // A measure far from its neighbors' is a false match (an object's
    // edge taken for a joint): dropped before spreading.
    const keep = new Uint8Array(warpCells * warpCells);
    for (let bj = 0; bj < warpCells; bj++) {
      for (let bi = 0; bi < warpCells; bi++) {
        const o = bj * warpCells + bi;
        if (!warpWeight[o]) continue;
        let agree = true;
        for (const axis of [0, 1]) {
          const around: number[] = [];
          for (let dj = -2; dj <= 2; dj++) {
            for (let di = -2; di <= 2; di++) {
              const qi = bi + di;
              const qj = bj + dj;
              if (qi < 0 || qj < 0 || qi >= warpCells || qj >= warpCells)
                continue;
              const q = qj * warpCells + qi;
              if (warpWeight[q]) around.push(warp[q * 3 + axis]);
            }
          }
          around.sort((a, b) => a - b);
          const median = around[Math.floor(around.length / 2)];
          if (
            around.length < 5 ||
            Math.abs(warp[o * 3 + axis] - median) > WARP_OUTLIER
          )
            agree = false;
        }
        keep[o] = agree ? 1 : 0;
      }
    }
    for (let o = 0; o < warpCells * warpCells; o++) {
      if (!keep[o]) {
        warpWeight[o] = 0;
        warp[o * 3] = 0;
        warp[o * 3 + 1] = 0;
      }
    }
    pushPull(warp, warpWeight, warpCells);
  }
  const shiftOut = new Float32Array(3);
  const shiftAt = (x: number, y: number) => {
    samplePlane(
      warp,
      warpCells,
      3,
      (x + half) / WARP_CELL - 0.5,
      (y + half) / WARP_CELL - 0.5,
      shiftOut,
    );
    return shiftOut;
  };

  const toLattice = (x: number, y: number) => {
    const shift = shiftAt(x, y);
    const u = x * c + y * s - phase[0] - shift[0];
    const v = -x * s + y * c - phase[1] - shift[1];
    const iu = Math.floor(u / period[0]);
    const iv = Math.floor(v / period[1]);
    return { iu, iv, fu: u - iu * period[0], fv: v - iv * period[1] };
  };
  // Inverse of toLattice, solved by a few fixed-point steps so that a
  // texture is always read inside the tile it was measured on.
  const toPlane = (u: number, v: number) => {
    const uu = u + phase[0];
    const vv = v + phase[1];
    let x = uu * c - vv * s;
    let y = uu * s + vv * c;
    for (let step = 0; step < 4; step++) {
      const shift = shiftAt(x, y);
      x = (uu + shift[0]) * c - (vv + shift[1]) * s;
      y = (uu + shift[0]) * s + (vv + shift[1]) * c;
    }
    return { x: x + half, y: y + half };
  };
  const key = (iu: number, iv: number) => (iu + 1000) * 4000 + (iv + 1000);

  // 2. Cells: visibility, color, uniformity.
  const cells = new Map<number, Cell>();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const { iu, iv, fu, fv } = toLattice(i - half, j - half);
      const id = key(iu, iv);
      let cell = cells.get(id);
      if (!cell) {
        cell = {
          iu,
          iv,
          pixels: 0,
          interior: 0,
          known: 0,
          masked: 0,
          sum: [0, 0, 0],
          sumLum2: 0,
          maxAlpha: 0,
          seen: 0,
          seenSum: [0, 0, 0],
        };
        cells.set(id, cell);
      }
      cell.pixels++;
      cell.maxAlpha = Math.max(cell.maxAlpha, alphaAt[k]);
      if (mask[k]) cell.masked++;
      else if (
        fu > GROUT_MARGIN * period[0] &&
        fu < (1 - GROUT_MARGIN) * period[0] &&
        fv > GROUT_MARGIN * period[1] &&
        fv < (1 - GROUT_MARGIN) * period[1]
      ) {
        cell.seen++;
        cell.seenSum[0] += plane[k * 3];
        cell.seenSum[1] += plane[k * 3 + 1];
        cell.seenSum[2] += plane[k * 3 + 2];
      }
      const inside =
        fu > INTERIOR * period[0] &&
        fu < (1 - INTERIOR) * period[0] &&
        fv > INTERIOR * period[1] &&
        fv < (1 - INTERIOR) * period[1];
      if (!inside) continue;
      cell.interior++;
      if (mask[k] || near[k] > 0) continue;
      cell.known++;
      cell.sum[0] += plane[k * 3];
      cell.sum[1] += plane[k * 3 + 1];
      cell.sum[2] += plane[k * 3 + 2];
      cell.sumLum2 += lum[k] * lum[k];
    }
  }
  const area = period[0] * period[1];
  const meanOf = (cell: Cell): [number, number, number] => [
    cell.sum[0] / cell.known,
    cell.sum[1] / cell.known,
    cell.sum[2] / cell.known,
  ];
  const distance = (a: number[], b: number[]) =>
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // Clean references: whole tile visible, away from the hole, uniform.
  const complete = [...cells.values()].filter(
    (cell) =>
      cell.pixels > area * 0.97 &&
      cell.masked === 0 &&
      cell.known > cell.interior * 0.97 &&
      cell.maxAlpha < maxAlpha,
  );
  const stdOf = (cell: Cell) => {
    const m = meanOf(cell);
    const l = luminance(m[0], m[1], m[2]);
    return Math.sqrt(Math.max(0, cell.sumLum2 / cell.known - l * l));
  };
  const stds = complete.map(stdOf).sort((a, b) => a - b);
  const typicalStd = stds[Math.floor(stds.length / 2)] ?? 0;
  // Not too grainy (an object, a stain)… nor too smooth: a tile blurred by
  // the stitching of the two lenses would paint textureless tiles (unless
  // that leaves too few tiles: a small room).
  const notGrainy = complete.filter((cell) => stdOf(cell) <= typicalStd * 1.6);
  const textured = notGrainy.filter((cell) => stdOf(cell) >= typicalStd * 0.6);
  const uniform = textured.length >= MIN_TEXTURED ? textured : notGrainy;
  // A speck, a cable end or a chair foot barely moves the tile's average but
  // would be copied into every tile made from it: count clearly off pixels.
  const candidates = new Map<
    number,
    { cell: Cell; mean: number; off: number }
  >();
  for (const cell of uniform) {
    const m = meanOf(cell);
    candidates.set(key(cell.iu, cell.iv), {
      cell,
      mean: luminance(m[0], m[1], m[2]),
      off: 0,
    });
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const { iu, iv, fu, fv } = toLattice(i - half, j - half);
      const entry = candidates.get(key(iu, iv));
      if (!entry) continue;
      const inside =
        fu > INTERIOR * period[0] &&
        fu < (1 - INTERIOR) * period[0] &&
        fv > INTERIOR * period[1] &&
        fv < (1 - INTERIOR) * period[1];
      // Up to the joints, the whole tile is copied: anything bright at its
      // edge (a toilet base, a door frame, a skirting) disqualifies it too.
      if (inside && Math.abs(lum[j * n + i] - entry.mean) > SPECK_LEVELS) {
        entry.off++;
      }
    }
  }
  const references = [...candidates.values()]
    .filter((e) => e.off <= e.cell.interior * MAX_SPECK_SHARE)
    .map((e) => e.cell);
  if (references.length < 3) {
    return {
      filled: null,
      stats: `${latticeStats}, trop peu de carreaux propres`,
    };
  }

  // Tile colors (greedy clustering of the reference means).
  const palette: { mean: number[]; members: Cell[] }[] = [];
  for (const cell of references) {
    const m = meanOf(cell);
    const hit = palette.find((p) => distance(p.mean, m) < COLOR_MERGE);
    if (hit) {
      hit.members.push(cell);
      const count = hit.members.length;
      hit.mean = hit.mean.map((v, i) => v + (m[i] - v) / count);
    } else palette.push({ mean: m, members: [cell] });
  }
  // A "color" seen on only a couple of tiles, close to another one, is a
  // shade (a tile in a shadow, under a lamp): merged into the nearest color.
  const minMembers = Math.max(3, references.length * MIN_COLOR_SHARE);
  for (let p = palette.length - 1; p >= 0 && palette.length > 1; p--) {
    if (palette[p].members.length >= minMembers) continue;
    const [rare] = palette.splice(p, 1);
    let into = 0;
    for (let q = 1; q < palette.length; q++) {
      if (
        distance(palette[q].mean, rare.mean) <
        distance(palette[into].mean, rare.mean)
      )
        into = q;
    }
    // A clearly different color (dark accent tiles) stays, however rare.
    if (distance(palette[into].mean, rare.mean) > SHADE_DISTANCE) {
      palette.splice(p, 0, rare);
      continue;
    }
    const target = palette[into];
    const count = target.members.length + rare.members.length;
    target.mean = target.mean.map(
      (v, i) =>
        (v * target.members.length + rare.mean[i] * rare.members.length) /
        count,
    );
    target.members.push(...rare.members);
  }
  // Two colors of the same hue a few levels apart are one tile, partly in a
  // shadow (the tripod's, a bin's): merged into the more common one, or a
  // hidden tile seen only in that shadow would be painted darker than it is.
  const lumOf = (m: number[]) => luminance(m[0], m[1], m[2]);
  const hueGap = (a: number[], b: number[]) => {
    const la = lumOf(a);
    const lb = lumOf(b);
    return Math.hypot(...a.map((v, ch) => v - la - (b[ch] - lb)));
  };
  palette.sort((a, b) => b.members.length - a.members.length);
  for (let p = palette.length - 1; p > 0; p--) {
    const shade = palette[p];
    const into = palette
      .slice(0, p)
      .find(
        (q) =>
          Math.abs(lumOf(q.mean) - lumOf(shade.mean)) < SHADE_MERGE_LEVELS &&
          hueGap(q.mean, shade.mean) < 2 * HUE_LEVELS,
      );
    if (!into) continue;
    const count = into.members.length + shade.members.length;
    into.mean = into.mean.map(
      (v, i) =>
        (v * into.members.length + shade.mean[i] * shade.members.length) /
        count,
    );
    into.members.push(...shade.members);
    palette.splice(p, 1);
  }
  const nearestColor = (m: number[]) => {
    let bestIndex = 0;
    for (let p = 1; p < palette.length; p++) {
      if (distance(palette[p].mean, m) < distance(palette[bestIndex].mean, m)) {
        bestIndex = p;
      }
    }
    return bestIndex;
  };

  // 3. Color of each tile: visible part, else majority of the neighbors.
  const colorOf = new Map<number, number>();
  for (const [id, cell] of cells) {
    // Own color only for mostly visible tiles: a tile seen only at its edge
    // next to the hole is often in the tripod's shadow and would come out dark.
    // A partly visible one keeps its color if it matches a shade closely
    // (a shadow would shift it): a half-hidden accent tile stays dark.
    const mean = meanOf(cell);
    const color = nearestColor(mean);
    const mostlySeen = cell.known >= cell.interior * OWN_COLOR_SHARE;
    const partlySeen =
      cell.known >= cell.interior * PARTIAL_COLOR_SHARE &&
      distance(palette[color].mean, mean) < COLOR_MERGE / 2;
    if ((mostlySeen || partlySeen) && cell.known > 50) {
      colorOf.set(id, color);
      continue;
    }
    // Interior hidden, but a strip seen along an edge (next to the hole)
    // that matches a shade: a half-hidden accent tile.
    if (cell.known === 0 && cell.seen >= area * PARTIAL_COLOR_SHARE) {
      const edge = cell.seenSum.map((v) => v / cell.seen);
      const edgeColor = nearestColor(edge);
      if (distance(palette[edgeColor].mean, edge) < COLOR_MERGE) {
        colorOf.set(id, edgeColor);
      }
    }
  }
  const hidden = [...cells.entries()].filter(
    ([id, cell]) => cell.masked > 0 && !colorOf.has(id),
  );
  // Passes vote on the colors known at their start (not tile after tile: a
  // first hidden tile next to a lone accent tile would take its color and
  // pass it down the whole row). Sides count 1, corners 0.7, and a straight
  // line (same color on both opposite sides) 0.5 more, so stripes continue.
  const SIDES: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const CORNERS: [number, number][] = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (
    let pass = 0;
    pass < 8 && hidden.some(([id]) => !colorOf.has(id));
    pass++
  ) {
    const decided: [number, number][] = [];
    for (const [id, cell] of hidden) {
      if (colorOf.has(id)) continue;
      const at = (du: number, dv: number) =>
        colorOf.get(key(cell.iu + du, cell.iv + dv));
      const votes = new Map<number, number>();
      const vote = (color: number | undefined, weight: number) => {
        if (color !== undefined) {
          votes.set(color, (votes.get(color) ?? 0) + weight);
        }
      };
      for (const [du, dv] of SIDES) vote(at(du, dv), 1);
      for (const [du, dv] of CORNERS) vote(at(du, dv), 0.7);
      for (const [du, dv] of [
        [1, 0],
        [0, 1],
      ]) {
        const color = at(du, dv);
        if (color !== undefined && color === at(-du, -dv)) vote(color, 0.5);
      }
      let pick = -1;
      let most = 0;
      for (const [color, weight] of votes) {
        // Ties go to the more common color (the palette is sorted by count).
        if (weight > most || (weight === most && color < pick)) {
          most = weight;
          pick = color;
        }
      }
      if (pick >= 0) decided.push([id, pick]);
    }
    for (const [id, color] of decided) colorOf.set(id, color);
  }

  // Reference tile for each (hidden or border) tile: one of the closest clean
  // tiles of its color, varied so that neighbors do not repeat one texture.
  // Reference tiles for each (hidden or border) tile: the closest clean
  // tiles of its color, starting at a varied one so that neighbors do not
  // repeat one texture. The next ones stand in, pixel by pixel, where the
  // first shows something foreign at its edge (a toilet base, a door frame).
  const referenceOf = new Map<number, Cell[]>();
  const referencesFor = (id: number, cell: Cell): Cell[] => {
    const cached = referenceOf.get(id);
    if (cached) return cached;
    const color = colorOf.get(id);
    if (color === undefined) return [];
    const near = palette[color].members
      .map((r) => ({ r, d: Math.hypot(r.iu - cell.iu, r.iv - cell.iv) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 6)
      .map((e) => e.r);
    const start =
      Math.abs(cell.iu * 7 + cell.iv * 13) % Math.min(4, near.length || 1);
    const ordered = [...near.slice(start), ...near.slice(0, start)];
    referenceOf.set(id, ordered);
    return ordered;
  };
  /**
   * A point computed in a tile really lies in it, inside the view (far from
   * the hole the bent lattice is extrapolated and may be off).
   */
  const readable = (src: { x: number; y: number }, cell: Cell) => {
    const si = Math.round(src.x - 0.5);
    const sj = Math.round(src.y - 0.5);
    if (si < 0 || sj < 0 || si >= n || sj >= n) return false;
    if (alphaAt[sj * n + si] > maxAlpha) return false;
    const at = toLattice(src.x - half, src.y - half);
    return at.iu === cell.iu && at.iv === cell.iv;
  };
  /** How unlike its tile a pixel is: brightness above, or hue (0 = fits). */
  const foreignness = (rgb: Float32Array, mean: number[]) => {
    const l = luminance(rgb[0], rgb[1], rgb[2]);
    const ml = luminance(mean[0], mean[1], mean[2]);
    let hue = 0;
    for (let ch = 0; ch < 3; ch++) {
      const d = rgb[ch] - l - (mean[ch] - ml);
      hue += d * d;
    }
    return Math.max(
      0,
      (l - ml) / SPECK_LEVELS - 1,
      Math.sqrt(hue) / HUE_LEVELS - 1,
    );
  };

  // 4. Paint: the hole and its border band (the band is only used to measure
  // the mismatch and correct the lighting).
  const synth = new Float32Array(n * n * 3);
  const painted = new Uint8Array(n * n);
  const sample = new Float32Array(3);
  const offsets: [number, number][] = [];
  for (let dv = -NEIGHBOR_REACH; dv <= NEIGHBOR_REACH; dv++) {
    for (let du = -NEIGHBOR_REACH; du <= NEIGHBOR_REACH; du++) {
      if (du || dv) offsets.push([du, dv]);
    }
  }
  offsets.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  const usable = (cell: Cell | undefined): cell is Cell =>
    !!cell &&
    cell.known >= cell.interior * 0.5 &&
    stdOf(cell) <= typicalStd * 2;
  // Same shade first (the visible part of the tile tells it), then nearest.
  const orders = new Map<number, [number, number][]>();
  const neighborOrder = (id: number, cell: Cell) => {
    const cached = orders.get(id);
    if (cached) return cached;
    const shade =
      cell.known > 50
        ? luminance(...(meanOf(cell) as [number, number, number]))
        : null;
    const rank = ([du, dv]: [number, number]) => {
      const source = cells.get(key(cell.iu + du, cell.iv + dv));
      const far =
        shade === null || !source || source.known === 0
          ? 0
          : Math.abs(
                luminance(...(meanOf(source) as [number, number, number])) -
                  shade,
              ) > SHADE_LEVELS
            ? 1
            : 0;
      return far * 100 + Math.hypot(du, dv);
    };
    const order = [...offsets].sort((a, b) => rank(a) - rank(b));
    orders.set(id, order);
    return order;
  };
  for (let k = 0; k < n * n; k++) {
    if (!mask[k] && near[k] <= 0) continue;
    const i = k % n;
    const j = (k - i) / n;
    const { iu, iv, fu, fv } = toLattice(i - half, j - half);
    const id = key(iu, iv);
    const cell = cells.get(id);
    if (!cell) continue;
    if (neighbors) {
      // Nearest tile of the same shade whose pixel at the same place is
      // visible floor.
      let copied = false;
      for (const [du, dv] of neighborOrder(id, cell)) {
        const source = cells.get(key(iu + du, iv + dv));
        if (!usable(source)) continue;
        const src = toPlane(
          (iu + du) * period[0] + fu,
          (iv + dv) * period[1] + fv,
        );
        if (!readable(src, source)) continue;
        const sk = Math.round(src.y - 0.5) * n + Math.round(src.x - 0.5);
        if (mask[sk] || near[sk] > 0 || alphaAt[sk] > maxAlpha) continue;
        samplePlane(plane, n, 3, src.x - 0.5, src.y - 0.5, sample);
        if (foreignness(sample, meanOf(source)) > 0) continue;
        synth[k * 3] = sample[0];
        synth[k * 3 + 1] = sample[1];
        synth[k * 3 + 2] = sample[2];
        painted[k] = 1;
        copied = true;
        break;
      }
      if (copied) continue;
    }
    const refs = referencesFor(id, cell);
    if (refs.length === 0) {
      if (mask[k])
        return { filled: null, stats: `${latticeStats}, carreau sans couleur` };
      continue;
    }
    // First reference whose pixel here belongs to the tile, else the same
    // read mirrored (a tile is symmetric between its joints: a dirty corner
    // is replaced by a clean one), else the least foreign pixel.
    let ref = refs[0];
    let at = [fu, fv];
    let least = Number.POSITIVE_INFINITY;
    search: for (const flip of [0, 1, 2, 3]) {
      const u = flip & 1 ? period[0] - fu : fu;
      const v = flip & 2 ? period[1] - fv : fv;
      for (const candidate of refs) {
        const src = toPlane(
          candidate.iu * period[0] + u,
          candidate.iv * period[1] + v,
        );
        if (!readable(src, candidate)) continue;
        samplePlane(plane, n, 3, src.x - 0.5, src.y - 0.5, sample);
        const score = foreignness(sample, meanOf(candidate));
        if (score < least) {
          least = score;
          ref = candidate;
          at = [u, v];
          if (score === 0) break search;
        }
      }
    }
    {
      const src = toPlane(
        ref.iu * period[0] + at[0],
        ref.iv * period[1] + at[1],
      );
      samplePlane(plane, n, 3, src.x - 0.5, src.y - 0.5, sample);
    }
    // Brought to its color's mean: references lit differently would otherwise
    // form a checkerboard; the local light comes from the border correction.
    const target = palette[colorOf.get(id) as number].mean;
    const refMean = meanOf(ref);
    synth[k * 3] = sample[0] - refMean[0] + target[0];
    synth[k * 3 + 1] = sample[1] - refMean[1] + target[1];
    synth[k * 3 + 2] = sample[2] - refMean[2] + target[2];
    painted[k] = 1;
  }

  // Border check and smooth lighting correction.
  const diff = new Float32Array(n * n * 3);
  const weight = new Float32Array(n * n);
  let cost = 0;
  let count = 0;
  const bandDiffLum: number[] = [];
  for (let k = 0; k < n * n; k++) {
    if (mask[k] || near[k] <= 0 || !painted[k]) continue;
    let d2 = 0;
    for (let ch = 0; ch < 3; ch++) {
      const d = plane[k * 3 + ch] - synth[k * 3 + ch];
      diff[k * 3 + ch] = d;
      d2 += d * d;
    }
    // Light is measured inside tiles only: next to a joint, a joint a pixel
    // or two off would read as a dark smudge and be spread into the hole.
    const i = k % n;
    const { fu, fv } = toLattice(i - half, (k - i) / n - half);
    const margin = GROUT_MARGIN;
    if (
      fu > margin * period[0] &&
      fu < (1 - margin) * period[0] &&
      fv > margin * period[1] &&
      fv < (1 - margin) * period[1]
    ) {
      weight[k] = 1;
    }
    bandDiffLum.push(luminance(diff[k * 3], diff[k * 3 + 1], diff[k * 3 + 2]));
    cost += Math.min(d2, MAX_PIXEL_COST);
    count++;
  }
  const bandCost = cost / Math.max(1, count);
  // The ends of the legs' shadows reach the border: those pixels are much
  // darker than the rest of the border and must not darken the new tiles.
  bandDiffLum.sort((a, b) => a - b);
  const typicalDiff = bandDiffLum[Math.floor(bandDiffLum.length / 2)] ?? 0;
  for (let k = 0; k < n * n; k++) {
    if (!weight[k]) continue;
    const l = luminance(diff[k * 3], diff[k * 3 + 1], diff[k * 3 + 2]);
    if (l < typicalDiff - SHADOW_LEVELS) weight[k] = 0;
  }
  const stats = `${latticeStats}, ${palette.length} teinte(s) (${palette.map((p) => `${p.members.length}×${Math.round(luminance(p.mean[0], p.mean[1], p.mean[2]))}`).join(", ")}), bord ${Math.round(bandCost)}`;
  // (The neighbor copy is chosen by hand for a photo: not second-guessed.)
  if (!neighbors && bandCost > MAX_BAND_COST) return { filled: null, stats };
  pushPull(diff, weight, n);
  const out = Float32Array.from(plane);
  for (let k = 0; k < n * n; k++) {
    if (!mask[k]) continue;
    for (let ch = 0; ch < 3; ch++) {
      out[k * 3 + ch] = synth[k * 3 + ch] + diff[k * 3 + ch];
    }
  }
  return { filled: out, stats };
}
