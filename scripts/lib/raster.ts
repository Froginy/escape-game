/*
 * Small raster helpers shared by the tripod removal (nadir.ts) and the
 * tile regeneration (tiles.ts). Images are Float32Array, row-major, square
 * (n × n) unless stated otherwise.
 */

export type Rgb = Float32Array; // 3 floats per pixel

export const luminance = (r: number, g: number, b: number) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

export function sampleEquirect(
  data: Buffer,
  width: number,
  height: number,
  u: number,
  v: number,
  out: Rgb,
  o: number,
) {
  const x0 = Math.floor(u - 0.5);
  const y0 = Math.min(height - 2, Math.max(0, Math.floor(v - 0.5)));
  const fx = u - 0.5 - x0;
  const fy = Math.min(1, Math.max(0, v - 0.5 - y0));
  const xa = ((x0 % width) + width) % width;
  const xb = (xa + 1) % width;
  for (let c = 0; c < 3; c++) {
    const p00 = data[(y0 * width + xa) * 3 + c];
    const p10 = data[(y0 * width + xb) * 3 + c];
    const p01 = data[((y0 + 1) * width + xa) * 3 + c];
    const p11 = data[((y0 + 1) * width + xb) * 3 + c];
    out[o + c] =
      p00 * (1 - fx) * (1 - fy) +
      p10 * fx * (1 - fy) +
      p01 * (1 - fx) * fy +
      p11 * fx * fy;
  }
}

export function samplePlane(
  plane: Float32Array,
  n: number,
  channels: number,
  x: number,
  y: number,
  out: Float32Array,
) {
  const x0 = Math.min(n - 2, Math.max(0, Math.floor(x)));
  const y0 = Math.min(n - 2, Math.max(0, Math.floor(y)));
  const fx = Math.min(1, Math.max(0, x - x0));
  const fy = Math.min(1, Math.max(0, y - y0));
  for (let c = 0; c < channels; c++) {
    const at = (xx: number, yy: number) => plane[(yy * n + xx) * channels + c];
    out[c] =
      at(x0, y0) * (1 - fx) * (1 - fy) +
      at(x0 + 1, y0) * fx * (1 - fy) +
      at(x0, y0 + 1) * (1 - fx) * fy +
      at(x0 + 1, y0 + 1) * fx * fy;
  }
}

/** Fills pixels with weight < 1 from their surroundings (push-pull pyramid). */
export function pushPull(rgb: Rgb, weight: Float32Array, n: number): void {
  if (n <= 1) return;
  const m = Math.ceil(n / 2);
  const coarse = new Float32Array(m * m * 3);
  const coarseW = new Float32Array(m * m);
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let w = 0;
      for (let dj = 0; dj < 2; dj++) {
        for (let di = 0; di < 2; di++) {
          const x = 2 * i + di;
          const y = 2 * j + dj;
          if (x >= n || y >= n) continue;
          const k = y * n + x;
          const wk = weight[k];
          r += rgb[k * 3] * wk;
          g += rgb[k * 3 + 1] * wk;
          b += rgb[k * 3 + 2] * wk;
          w += wk;
        }
      }
      const k = j * m + i;
      if (w > 0) {
        coarse[k * 3] = r / w;
        coarse[k * 3 + 1] = g / w;
        coarse[k * 3 + 2] = b / w;
      }
      coarseW[k] = Math.min(1, w);
    }
  }
  pushPull(coarse, coarseW, m);
  const up = new Float32Array(3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const w = weight[k];
      if (w >= 1) continue;
      samplePlane(coarse, m, 3, (i - 0.5) / 2, (j - 0.5) / 2, up);
      for (let c = 0; c < 3; c++) {
        rgb[k * 3 + c] = rgb[k * 3 + c] * w + up[c] * (1 - w);
      }
      weight[k] = 1;
    }
  }
}

export function boxBlur(
  src: Float32Array,
  n: number,
  radius: number,
): Float32Array {
  const tmp = new Float32Array(n * n);
  const out = new Float32Array(n * n);
  const size = 2 * radius + 1;
  for (let j = 0; j < n; j++) {
    const row = j * n;
    let s = 0;
    for (let d = -radius; d <= radius; d++) {
      s += src[row + Math.min(n - 1, Math.max(0, d))];
    }
    for (let i = 0; i < n; i++) {
      tmp[row + i] = s / size;
      s +=
        src[row + Math.min(n - 1, i + radius + 1)] -
        src[row + Math.max(0, i - radius)];
    }
  }
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let d = -radius; d <= radius; d++) {
      s += tmp[Math.min(n - 1, Math.max(0, d)) * n + i];
    }
    for (let j = 0; j < n; j++) {
      out[j * n + i] = s / size;
      s +=
        tmp[Math.min(n - 1, j + radius + 1) * n + i] -
        tmp[Math.max(0, j - radius) * n + i];
    }
  }
  return out;
}
