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

export function loadEnvTexture(url: string): Promise<Texture> {
  let promise = envCache.get(url);
  if (!promise) {
    promise = (async () => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 512;
      canvas.getContext("2d")?.drawImage(image, 0, 0, 1024, 512);
      const texture = new CanvasTexture(canvas);
      texture.mapping = EquirectangularReflectionMapping;
      texture.colorSpace = SRGBColorSpace;
      return texture;
    })();
    envCache.set(url, promise);
  }
  return promise;
}
