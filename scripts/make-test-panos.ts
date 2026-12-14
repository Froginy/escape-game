/**
 * bun run make:test-panos
 *
 * Generates two synthetic 8192×4096 equirectangular JPGs (gradient + yaw/pitch
 * grid + label) in assets-src/panos/ for the demo. No external download.
 * Yaw 0 is the image center, as in Photo Sphere Viewer.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ROOT } from "./lib/assets";

const W = 8192;
const H = 4096;
const OUT_DIR = path.join(ROOT, "assets-src", "panos");

const SCENES = [
  { id: "scene-a", label: "SCENE A", from: "#1e3a8a", to: "#6d28d9" },
  // Variant of scene A shown once the drawer flag is set (tests image variants).
  {
    id: "scene-a-tiroir-ouvert",
    label: "SCENE A · TIROIR OUVERT",
    from: "#065f46",
    to: "#6d28d9",
  },
  { id: "scene-b", label: "SCENE B", from: "#9a3412", to: "#be123c" },
];

const yawToX = (deg: number) => W / 2 + (deg / 360) * W;
const pitchToY = (deg: number) => H / 2 - (deg / 180) * H;

function svg(label: string, from: string, to: string): string {
  const parts: string[] = [];

  for (let yaw = -180; yaw <= 180; yaw += 15) {
    const x = yawToX(yaw);
    const major = yaw % 90 === 0;
    parts.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="white" stroke-opacity="${major ? 0.6 : 0.25}" stroke-width="${major ? 6 : 3}"/>`,
    );
    if (yaw % 30 === 0 && yaw > -180) {
      parts.push(
        `<text x="${x + 12}" y="${pitchToY(0) - 16}" font-size="56" fill="white" fill-opacity="0.85">${yaw}°</text>`,
      );
    }
  }
  for (let pitch = -75; pitch <= 75; pitch += 15) {
    const y = pitchToY(pitch);
    const horizon = pitch === 0;
    parts.push(
      `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${horizon ? "#fde047" : "white"}" stroke-opacity="${horizon ? 0.9 : 0.25}" stroke-width="${horizon ? 8 : 3}"/>`,
    );
    if (!horizon) {
      parts.push(
        `<text x="${yawToX(0) + 12}" y="${y - 12}" font-size="44" fill="white" fill-opacity="0.7">${pitch > 0 ? "+" : ""}${pitch}°</text>`,
      );
    }
  }
  // Main label at yaw 0 and a smaller copy behind the viewer (yaw 180).
  const size = Math.min(380, Math.round(5400 / (label.length * 0.62)));
  parts.push(
    `<text x="${yawToX(0)}" y="${pitchToY(12)}" font-size="${size}" font-weight="700" text-anchor="middle" fill="white">${label}</text>`,
    `<text x="${yawToX(179)}" y="${pitchToY(10)}" font-size="160" font-weight="700" text-anchor="end" fill="white" fill-opacity="0.8">${label}</text>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <g font-family="Helvetica, Arial, sans-serif">${parts.join("")}</g>
</svg>`;
}

await mkdir(OUT_DIR, { recursive: true });
for (const scene of SCENES) {
  const out = path.join(OUT_DIR, `${scene.id}.jpg`);
  await sharp(Buffer.from(svg(scene.label, scene.from, scene.to)))
    .jpeg({ quality: 92 })
    .toFile(out);
  console.log(`✓ ${path.relative(ROOT, out)}`);
}
