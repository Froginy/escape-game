import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
  type Texture,
} from "three";

/*
 * Environment lighting from the room panorama. The image is already in the
 * HTTP cache (the 360 viewer loaded it), so this costs no bandwidth; it is
 * downscaled to 1024×512, plenty for lighting and far lighter on GPU memory.
 * Shared by the inspection view and the objects placed in the panorama.
 */
const envCache = new Map<string, Promise<Texture>>();
/** Same textures, once made: usable synchronously. */
const envReady = new Map<string, Texture>();

function toEnvTexture(source: CanvasImageSource): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  canvas.getContext("2d")?.drawImage(source, 0, 0, 1024, 512);
  const texture = new CanvasTexture(canvas);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function loadEnvTexture(url: string): Promise<Texture> {
  let promise = envCache.get(url);
  if (!promise) {
    promise = (async () => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = url;
      await image.decode();
      const texture = toEnvTexture(image);
      envReady.set(url, texture);
      return texture;
    })();
    envCache.set(url, promise);
  }
  return promise;
}

/**
 * The environment of `url` right now, from the image the 360 viewer already
 * decoded (`image`, its texture's image): no second decode, no wait. Null if
 * that image cannot be drawn.
 */
export function envTextureFrom(url: string, image: unknown): Texture | null {
  const ready = envReady.get(url);
  if (ready) return ready;
  const drawable =
    image instanceof HTMLImageElement ||
    image instanceof HTMLCanvasElement ||
    image instanceof ImageBitmap ||
    (typeof OffscreenCanvas !== "undefined" &&
      image instanceof OffscreenCanvas);
  if (!drawable) return null;
  const texture = toEnvTexture(image);
  envReady.set(url, texture);
  envCache.set(url, Promise.resolve(texture));
  return texture;
}
