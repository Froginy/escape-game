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
/** Reference tiles: pixels this far from the tile mean are specks… */
const SPECK_LEVELS = 38;
/** …and a reference may have at most this share of them. */
const MAX_SPECK_SHARE = 0.002;
/** Two tile colors closer than this (RGB distance) are the same color. */
const COLOR_MERGE = 24;
/** Grout positions are refined on grout samples within this radius (px)… */
const LOCAL_PHASE_RADIUS = 680;
/** …by up to this shift (px). */
const PHASE_SEARCH = 12;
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
};

export function regenerateTiles(
  plane: Rgb,
  mask: Float32Array,
  n: number,
  alphaAt: Float32Array,
  /** Floor seen within this angle from the nadir is used (rad). */
  maxAlpha: number,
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

  const toLattice = (x: number, y: number) => {
    const u = x * c + y * s - phase[0];
    const v = -x * s + y * c - phase[1];
    const iu = Math.floor(u / period[0]);
    const iv = Math.floor(v / period[1]);
    return { iu, iv, fu: u - iu * period[0], fv: v - iv * period[1] };
  };
  const toPlane = (u: number, v: number) => {
    const uu = u + phase[0];
    const vv = v + phase[1];
    return { x: uu * c - vv * s + half, y: uu * s + vv * c + half };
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
        };
        cells.set(id, cell);
      }
      cell.pixels++;
      cell.maxAlpha = Math.max(cell.maxAlpha, alphaAt[k]);
      if (mask[k]) cell.masked++;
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
  const uniform = complete.filter((cell) => stdOf(cell) <= typicalStd * 1.6);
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
    if (cell.known >= cell.interior * OWN_COLOR_SHARE && cell.known > 50) {
      colorOf.set(id, nearestColor(meanOf(cell)));
    }
  }
  const hidden = [...cells.entries()].filter(
    ([id, cell]) => cell.masked > 0 && !colorOf.has(id),
  );
  for (
    let pass = 0;
    pass < 6 && hidden.some(([id]) => !colorOf.has(id));
    pass++
  ) {
    for (const [id, cell] of hidden) {
      if (colorOf.has(id)) continue;
      const votes = new Map<number, number>();
      for (const [du, dv] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const color = colorOf.get(key(cell.iu + du, cell.iv + dv));
        if (color !== undefined) votes.set(color, (votes.get(color) ?? 0) + 1);
      }
      let pick = -1;
      let most = 0;
      for (const [color, count] of votes) {
        if (count > most) {
          most = count;
          pick = color;
        }
      }
      if (pick >= 0) colorOf.set(id, pick);
    }
  }

  // Reference tile for each (hidden or border) tile: one of the closest clean
  // tiles of its color, varied so that neighbors do not repeat one texture.
  const referenceOf = new Map<number, Cell>();
  const referenceFor = (id: number, cell: Cell): Cell | null => {
    const cached = referenceOf.get(id);
    if (cached) return cached;
    const color = colorOf.get(id);
    if (color === undefined) return null;
    const candidates = palette[color].members
      .map((r) => ({ r, d: Math.hypot(r.iu - cell.iu, r.iv - cell.iv) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    if (candidates.length === 0) return null;
    const pick =
      candidates[Math.abs(cell.iu * 7 + cell.iv * 13) % candidates.length].r;
    referenceOf.set(id, pick);
    return pick;
  };

  // 4. Paint: the hole and its border band (the band is only used to measure
  // the mismatch and correct the lighting).
  const synth = new Float32Array(n * n * 3);
  const painted = new Uint8Array(n * n);
  const sample = new Float32Array(3);
  for (let k = 0; k < n * n; k++) {
    if (!mask[k] && near[k] <= 0) continue;
    const i = k % n;
    const j = (k - i) / n;
    const { iu, iv, fu, fv } = toLattice(i - half, j - half);
    const id = key(iu, iv);
    const cell = cells.get(id);
    if (!cell) continue;
    const ref = referenceFor(id, cell);
    if (!ref) {
      if (mask[k])
        return { filled: null, stats: `${latticeStats}, carreau sans couleur` };
      continue;
    }
    const src = toPlane(ref.iu * period[0] + fu, ref.iv * period[1] + fv);
    samplePlane(plane, n, 3, src.x - 0.5, src.y - 0.5, sample);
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
    weight[k] = 1;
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
  const stats = `${latticeStats}, ${palette.length} teinte(s), bord ${Math.round(bandCost)}`;
  if (bandCost > MAX_BAND_COST) return { filled: null, stats };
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
