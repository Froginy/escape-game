/*
 * CSS transform that lays a `width × height` DOM element onto a quadrilateral
 * on screen (the 4 projected corners of the laptop display): a projective
 * mapping, as `matrix3d`, with `transform-origin: 0 0`. When the quad is a
 * plain rectangle (camera square to the display), a 2D `matrix` is used
 * instead: the browser then rasterizes the text at its final size (sharp).
 */
export type Point = { x: number; y: number };

export function quadTransform(
  width: number,
  height: number,
  [p0, p1, p2, p3]: [Point, Point, Point, Point], // TL, TR, BR, BL
): string {
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = det ? (dx3 * dy2 - dx2 * dy3) / det : 0;
  const h = det ? (dx1 * dy3 - dx3 * dy1) / det : 0;
  // Unit square → quad, then pixels → unit square.
  const a = (p1.x - p0.x + g * p1.x) / width;
  const b = (p3.x - p0.x + h * p3.x) / height;
  const d = (p1.y - p0.y + g * p1.y) / width;
  const e = (p3.y - p0.y + h * p3.y) / height;
  const gw = g / width;
  const hh = h / height;
  // Perspective that shifts the far corner by less than a tenth of a pixel.
  if (Math.abs(gw * width) + Math.abs(hh * height) < 1e-4) {
    return `matrix(${a}, ${d}, ${b}, ${e}, ${p0.x}, ${p0.y})`;
  }
  return `matrix3d(${a}, ${d}, 0, ${gw}, ${b}, ${e}, 0, ${hh}, 0, 0, 1, 0, ${p0.x}, ${p0.y}, 0, 1)`;
}
