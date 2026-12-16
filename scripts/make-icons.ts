/**
 * bun run icons
 *
 * Makes the site icons from the LAOBIE logo (assets-src/photos/logo.png):
 * the logo on a cream medallion with a gold rim, as on the title screen (its
 * dark green letters would vanish on a dark tab bar otherwise).
 * - src/app/favicon.ico: 16, 32 and 48 px (PNG entries in an ICO file);
 * - src/app/icon.png: 512 px;
 * - src/app/apple-icon.png: 180 px, on an opaque background (iOS fills
 *   transparency with black).
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ROOT } from "./lib/assets";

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

const sizes = [16, 32, 48];
const favicon = ico(
  await Promise.all(
    sizes.map(async (size) => ({ size, data: await medallion(size) })),
  ),
);
await writeFile(path.join(APP, "favicon.ico"), favicon);
await writeFile(path.join(APP, "icon.png"), await medallion(512));
await writeFile(path.join(APP, "apple-icon.png"), await medallion(180, NIGHT));
console.log("✓ favicon.ico, icon.png, apple-icon.png");
