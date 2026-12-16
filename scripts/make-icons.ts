/**
 * bun run icons
 *
 * Makes the site icons from the LAOBIE logo (assets-src/photos/logo.png):
 * the logo on a cream medallion with a gold rim, as on the title screen (its
 * dark green letters would vanish on a dark tab bar otherwise).
 * - src/app/favicon.ico: 16, 32 and 48 px (PNG entries in an ICO file);
 * - src/app/icon.png: 512 px;
 * - src/app/apple-icon.png: 180 px, on an opaque background (iOS fills
 *   transparency with black);
 * - src/app/opengraph-image.jpg and twitter-image.jpg: the preview of a
 *   shared link (1200 × 630), the amphitheatre in perspective under the
 *   dark green veil of the title screen, with the medallion.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ROOT, readManifest } from "./lib/assets";

const LOGO = path.join(ROOT, "assets-src", "photos", "logo.png");
const APP = path.join(ROOT, "src", "app");
const CREAM = "#ede6cf";
const GOLD = "#cfae68";
const NIGHT = "#0c211a";

/** The medallion at `size` px, transparent around unless `background`. */
async function medallion(size: number, background?: string): Promise<Buffer> {
  const rim = Math.max(1, Math.round(size * 0.035));
  const inner = Math.round(size * 0.86);
  const disc = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      ${background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ""}
      <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - rim / 2}"
        fill="${CREAM}" stroke="${GOLD}" stroke-width="${rim}"/>
    </svg>`,
  );
  const logo = await sharp(LOGO)
    .resize(inner, inner, { fit: "contain", background: "#0000" })
    .png()
    .toBuffer();
  return sharp(disc)
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toBuffer();
}

/** ICO file holding PNG images (read by every current browser). */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

/**
 * Perspective view of an equirectangular panorama (yaw, pitch, horizontal
 * field of view in degrees), w × h px, raw RGB.
 */
async function perspective(
  file: string,
  view: { yaw: number; pitch: number; hfov: number },
  w: number,
  h: number,
): Promise<Buffer> {
  const { data, info } = await sharp(file)
    .resize(6000, 3000)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rad = Math.PI / 180;
  const yaw = view.yaw * rad;
  const pitch = view.pitch * rad;
  const f = w / 2 / Math.tan((view.hfov * rad) / 2);
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - w / 2;
      const dy = -(y - h / 2);
      const cy = dy * Math.cos(pitch) + f * Math.sin(pitch);
      const cz = -dy * Math.sin(pitch) + f * Math.cos(pitch);
      const lon = yaw + Math.atan2(dx, cz);
      const lat = Math.atan2(cy, Math.hypot(dx, cz));
      const u = (((lon / (2 * Math.PI) + 0.5) % 1) + 1) % 1;
      const v = 0.5 - lat / Math.PI;
      const sx = Math.min(info.width - 1, Math.floor(u * info.width));
      const sy = Math.min(info.height - 1, Math.floor(v * info.height));
      const si = (sy * info.width + sx) * 3;
      const oi = (y * w + x) * 3;
      out[oi] = data[si];
      out[oi + 1] = data[si + 1];
      out[oi + 2] = data[si + 2];
    }
  }
  return out;
}

/** Preview of a shared link: amphitheatre, veil, medallion, subtitle. */
async function openGraph(): Promise<Buffer> {
  const W = 1200;
  const H = 630;
  const pano = (await readManifest()).panos["rdc-amphi-tableau"]?.desktop;
  if (!pano) throw new Error("Panorama rdc-amphi-tableau absent du manifeste");
  // Toward the tiers of seats, as the player sees them.
  const raw = await perspective(
    path.join(ROOT, "public", pano),
    { yaw: 180, pitch: -6, hfov: 105 },
    W,
    H,
  );
  const background = await sharp(raw, {
    raw: { width: W, height: H, channels: 3 },
  })
    .blur(2.5)
    .png()
    .toBuffer();
  const veil = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="v" cx="50%" cy="45%" r="70%">
        <stop offset="0" stop-color="${NIGHT}" stop-opacity="0.55"/>
        <stop offset="1" stop-color="${NIGHT}" stop-opacity="0.92"/>
      </radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#v)"/>
      <text x="${W / 2}" y="582" text-anchor="middle" fill="${CREAM}"
        font-family="Georgia, 'Times New Roman', serif" font-size="34"
        letter-spacing="2">Escape game à 360° · IUT de Lens</text>
    </svg>`,
  );
  const logo = await medallion(420);
  return sharp(background)
    .composite([{ input: veil }, { input: logo, left: (W - 420) / 2, top: 78 }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

const sizes = [16, 32, 48];
const favicon = ico(
  await Promise.all(
    sizes.map(async (size) => ({ size, data: await medallion(size) })),
  ),
);
await writeFile(path.join(APP, "favicon.ico"), favicon);
await writeFile(path.join(APP, "icon.png"), await medallion(512));
await writeFile(path.join(APP, "apple-icon.png"), await medallion(180, NIGHT));
const preview = await openGraph();
await writeFile(path.join(APP, "opengraph-image.jpg"), preview);
await writeFile(path.join(APP, "twitter-image.jpg"), preview);
const alt = "LAOBIE, escape game à 360° dans l'IUT de Lens";
await writeFile(path.join(APP, "opengraph-image.alt.txt"), alt);
await writeFile(path.join(APP, "twitter-image.alt.txt"), alt);
console.log(
  "✓ favicon.ico, icon.png, apple-icon.png, opengraph-image.jpg, twitter-image.jpg",
);
