import {
  type BufferGeometry,
  CanvasTexture,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

/*
 * Procedural wood, generated on a canvas: no image download (Vercel bandwidth)
 * and no license question. One tileable grain field (growth rings, fibers,
 * pores) is computed once, then colored per tone. Grain runs along u.
 * Shared by the inspection model (R3F) and the panorama version (vanilla).
 */

/** Size of one texture tile, in meters (UVs are in world units / TILE_METERS). */
export const WOOD_TILE_METERS = 0.5;
const SIZE = 1024;

export type WoodTone = "medium" | "dark";

const PALETTES: Record<
  WoodTone,
  { early: [number, number, number]; late: [number, number, number] }
> = {
  // Warm walnut-like brown, close to the previous flat #8b5a2b
  medium: { early: [166, 112, 62], late: [84, 48, 22] },
  // Drawer inside: darker, less contrasted
  dark: { early: [112, 72, 38], late: [58, 34, 16] },
};

export type WoodTextures = {
  map: CanvasTexture;
  roughnessMap: CanvasTexture;
  bumpMap: CanvasTexture;
};

/* ---------- Tileable value noise ---------- */

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1442695041;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Value noise in [0, 1], periodic with (periodX, periodY) lattice cells. */
function noise(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const x0 = mod(xi, periodX);
  const x1 = mod(xi + 1, periodX);
  const y0 = mod(yi, periodY);
  const y1 = mod(yi + 1, periodY);
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** 3 octaves; u, v in [0, 1). */
function fbm(u: number, v: number, fx: number, fy: number, seed: number) {
  let sum = 0;
  let amp = 0.5;
  for (let o = 0; o < 3; o++) {
    const k = 2 ** o;
    sum += amp * noise(u * fx * k, v * fy * k, fx * k, fy * k, seed + o);
    amp *= 0.5;
  }
  return sum / 0.875;
}

/* ---------- Grain field ---------- */

type Field = { dark: Float32Array; pore: Float32Array; tint: Float32Array };
let field: Field | null = null;

function grainField(): Field {
  if (field) return field;
  const n = SIZE * SIZE;
  const dark = new Float32Array(n);
  const pore = new Float32Array(n);
  const tint = new Float32Array(n);
  const RINGS = 14; // growth rings across one tile

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const i = y * SIZE + x;
      // Rings bent by a slow, smooth warp (one bend per tile along the grain)
      // plus a little irregularity: the figure of flat-sawn boards.
      const warp =
        noise(u * 2, v * 2, 2, 2, 11) * 1.6 +
        noise(u * 4, v * 6, 4, 6, 13) * 0.2;
      const ring = (((v * RINGS + warp) % 1) + 1) % 1;
      // Earlywood darkens slowly into latewood, then resets sharply
      // (the reset is eased over the last 4% so it does not stair-step)
      const late = ring ** 4 * Math.min(1, (1 - ring) / 0.04);
      // Long fibers: stretched along the grain (low freq in u, high in v)
      const fiber =
        (noise(u * 6, v * 220, 6, 220, 23) - 0.5) * 0.28 +
        (noise(u * 3, v * 60, 3, 60, 29) - 0.5) * 0.2;
      // Pores: short dark dashes along the grain
      const p = noise(u * 70, v * 520, 70, 520, 37);
      const poreValue = Math.max(0, (p - 0.78) / 0.22);
      dark[i] = Math.min(
        1,
        Math.max(0, late * 0.6 + fiber + 0.12 + poreValue * 0.4),
      );
      pore[i] = poreValue;
      tint[i] = fbm(u, v, 2, 4, 51);
    }
  }
  field = { dark, pore, tint };
  return field;
}

/* ---------- Textures ---------- */

const cache = new Map<WoodTone, WoodTextures>();

function canvasTexture(
  draw: (data: Uint8ClampedArray) => void,
  srgb: boolean,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(SIZE, SIZE);
    draw(image.data);
    ctx.putImageData(image, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  return texture;
}

/** Cached per tone; the grain field itself is computed once (~1M pixels). */
export function getWoodTextures(tone: WoodTone): WoodTextures {
  const cached = cache.get(tone);
  if (cached) return cached;
  const { dark, pore, tint } = grainField();
  const { early, late } = PALETTES[tone];

  const map = canvasTexture((data) => {
    for (let i = 0; i < dark.length; i++) {
      const t = dark[i];
      const shade = 0.9 + tint[i] * 0.2;
      for (let c = 0; c < 3; c++) {
        data[i * 4 + c] = (early[c] + (late[c] - early[c]) * t) * shade;
      }
      data[i * 4 + 3] = 255;
    }
  }, true);

  // Varnished wood: latewood slightly glossier, pores rough
  const roughnessMap = canvasTexture((data) => {
    for (let i = 0; i < dark.length; i++) {
      const r = 150 - dark[i] * 30 + pore[i] * 90;
      data[i * 4] = r;
      data[i * 4 + 1] = r;
      data[i * 4 + 2] = r;
      data[i * 4 + 3] = 255;
    }
  }, false);

  // Relief: pores and latewood sit slightly lower
  const bumpMap = canvasTexture((data) => {
    for (let i = 0; i < dark.length; i++) {
      const h = 255 - dark[i] * 25 - pore[i] * 90;
      data[i * 4] = h;
      data[i * 4 + 1] = h;
      data[i * 4 + 2] = h;
      data[i * 4 + 3] = 255;
    }
  }, false);

  const textures = { map, roughnessMap, bumpMap };
  cache.set(tone, textures);
  return textures;
}

/* ---------- UVs ---------- */

/**
 * Replaces a box's UVs by world-scaled ones, grain along the board's longest
 * side, with a per-board offset so neighboring boards do not look identical.
 * `seed` picks the offset; `grain` forces the grain axis.
 */
export function applyWoodUVs(
  geometry: BufferGeometry,
  { seed = 0, grain }: { seed?: number; grain?: 0 | 1 | 2 } = {},
): void {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  if (!position || !normal || !uv) return;

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const extent = box
    ? [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z]
    : [1, 1, 1];
  const grainAxis = grain ?? (extent.indexOf(Math.max(...extent)) as 0 | 1 | 2);
  const offsetU = hash(seed, 1, 7);
  const offsetV = hash(seed, 2, 7);

  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [
      Math.abs(normal.getX(i)),
      Math.abs(normal.getY(i)),
      Math.abs(normal.getZ(i)),
    ];
    const faceAxis = n.indexOf(Math.max(...n));
    const inPlane = [0, 1, 2].filter((a) => a !== faceAxis);
    const uAxis = inPlane.includes(grainAxis) ? grainAxis : inPlane[0];
    const vAxis = inPlane.find((a) => a !== uAxis) ?? inPlane[1];
    uv.setXY(
      i,
      p[uAxis] / WOOD_TILE_METERS + offsetU,
      p[vAxis] / WOOD_TILE_METERS + offsetV,
    );
  }
  uv.needsUpdate = true;
}
