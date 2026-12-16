import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";

/*
 * Images laid over a flat thing of the photo (poster, sheet, screen) by their
 * four corners: the marker field `screen`. They are drawn with the panorama's
 * 3D objects (pano-objects), so they fade in and out with the photo.
 */

const MAX_SIDE = 1024;
/** Farthest corner: just inside the panorama sphere (radius 10). */
const DISTANCE = 9.5;

const loading = new Map<string, Promise<CanvasTexture>>();
const ready = new Map<string, CanvasTexture>();

/**
 * Loads `url` once for the whole game (kept, shared by every plaque): an SVG
 * is drawn at MAX_SIDE pixels, like a raster image.
 */
export function loadScreenTexture(url: string): Promise<CanvasTexture> {
  let promise = loading.get(url);
  if (!promise) {
    promise = new Promise<CanvasTexture>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const w = img.naturalWidth || MAX_SIDE;
        const h = img.naturalHeight || MAX_SIDE;
        const scale = MAX_SIDE / Math.max(w, h);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        canvas
          .getContext("2d")
          ?.drawImage(img, 0, 0, canvas.width, canvas.height);
        // Default color space: the pixels pass through untouched, like the
        // panorama's (PSV renders in LinearSRGB without conversion).
        const texture = new CanvasTexture(canvas);
        texture.anisotropy = 4;
        ready.set(url, texture);
        resolve(texture);
      };
      img.onerror = () => {
        loading.delete(url);
        reject(new Error(`Image introuvable : ${url}`));
      };
      img.src = url;
    });
    loading.set(url, promise);
  }
  return promise;
}

/** The texture of `url` if already loaded. */
export function screenTexture(url: string): CanvasTexture | null {
  return ready.get(url) ?? null;
}

/**
 * Positions of the 4 corners: each one slides along its own line of sight
 * (nothing moves on screen) until the four form a flat parallelogram, the
 * shape of a real rectangle in the room. The GPU then maps the image with an
 * exact perspective; on the sphere, the two triangles would fold along the
 * diagonal and straight lines would break in the middle.
 *
 * `rays`: unit directions of top-left, top-right, bottom-right, bottom-left.
 */
function flatten(rays: readonly Vector3[]): Vector3[] | null {
  const [tl, tr, br, bl] = rays;
  // Parallelogram: tl + br = tr + bl. With depth(tl) = 1, solve
  // a·tr − b·br + c·bl = tl for the other depths (Cramer's rule).
  const m = [tr, br.clone().negate(), bl];
  const det = (u: Vector3, v: Vector3, w: Vector3) =>
    u.dot(new Vector3().crossVectors(v, w));
  const d = det(m[0], m[1], m[2]);
  if (Math.abs(d) < 1e-9) return null;
  const depths = [
    1,
    det(tl, m[1], m[2]) / d,
    det(m[0], tl, m[2]) / d,
    det(m[0], m[1], tl) / d,
  ]; // tl, tr, br, bl
  if (depths.some((x) => !(x > 0))) return null;
  const scale = DISTANCE / Math.max(...depths);
  return rays.map((ray, i) => ray.clone().multiplyScalar(depths[i] * scale));
}

/**
 * Flat mesh showing `texture` on the 4 corners (`rays`, see `flatten`), or
 * null if they cannot form a flat shape. Its material is transparent (it
 * fades with the photo) and does not write depth.
 */
export function createScreenMesh(
  rays: readonly Vector3[],
  texture: CanvasTexture | null,
): Mesh<BufferGeometry, MeshBasicMaterial> | null {
  const corners = flatten(rays);
  if (!corners) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      corners.flatMap((v) => [v.x, v.y, v.z]),
      3,
    ),
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2),
  );
  geometry.setIndex([0, 3, 1, 1, 3, 2]);
  geometry.computeBoundingSphere();
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  return new Mesh(geometry, material);
}
