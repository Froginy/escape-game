import {
  CanvasTexture,
  type ColorRepresentation,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  type Object3D,
  PlaneGeometry,
  RepeatWrapping,
  type Texture,
} from "three";
import type { GameStateSnapshot } from "@/game/types";

/**
 * A 3D object rendered inside the Photo Sphere Viewer scene (vanilla three.js,
 * not R3F: PSV owns the renderer). One factory per object id, see index.ts.
 */
export type PanoObject = {
  /** Base center at the origin, front facing +z, in meters */
  root: Object3D;
  /** Syncs visible parts with the game state (drawer open…) */
  update(state: GameStateSnapshot): void;
  setHovered(hovered: boolean): void;
  setEnvMap(texture: Texture): void;
  dispose(): void;
};

/*
 * PSV renders with outputColorSpace = LinearSRGB so that panorama pixels pass
 * through untouched. Lit materials compute in linear space, so they would come
 * out too dark: encode to sRGB in the shader instead of at the renderer.
 */
function encodeSRGB(material: MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <colorspace_fragment>",
      "gl_FragColor = sRGBTransferOETF( gl_FragColor );",
    );
  };
}

/** Lit material for objects in the panorama; collects them for env/hover updates. */
export class MaterialSet {
  readonly all: MeshStandardMaterial[] = [];
  /** Materials that glow on hover */
  readonly highlightable: MeshStandardMaterial[] = [];

  create(
    params: MeshStandardMaterialParameters,
    { highlight = true }: { highlight?: boolean } = {},
  ): MeshStandardMaterial {
    const material = new MeshStandardMaterial(params);
    encodeSRGB(material);
    this.all.push(material);
    if (highlight) this.highlightable.push(material);
    return material;
  }

  setHovered(hovered: boolean, color: ColorRepresentation): void {
    for (const material of this.highlightable) {
      material.emissive.set(hovered ? color : 0x000000);
    }
  }

  setEnvMap(texture: Texture): void {
    for (const material of this.all) {
      material.envMap = texture;
      // three samples equirect maps with u = 0.5 on +x, PSV puts the image
      // center (yaw 0) on +z: turn the lookup a quarter turn (the uniform is
      // the transposed rotation, hence the minus sign).
      material.envMapRotation.set(0, -Math.PI / 2, 0);
      material.envMapIntensity = 0.6;
      material.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const material of this.all) material.dispose();
  }
}

/** Fine noise used as bump map: leatherette, grained covers. */
export function grainTexture(repeat = 6): CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = 110 + Math.random() * 110;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

/**
 * Ambient occlusion where an object meets its surface: darkest along the
 * footprint (width × depth, m), fading out over `spread` meters. Drawn as
 * stacked rounded rectangles (a blur that also works where canvas filters
 * are not supported). Cast shadows are handled by real lights (index.ts).
 */
export function createContactShadow(
  width: number,
  depth: number,
  spread: number,
  opacity = 0.6,
): Mesh {
  const planeW = width + 2 * spread;
  const planeD = depth + 2 * spread;
  const scale = 256 / Math.max(planeW, planeD); // px per meter
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(planeW * scale);
  canvas.height = Math.ceil(planeD * scale);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const steps = 24;
    ctx.fillStyle = `rgba(0,0,0,${1 / steps})`;
    for (let k = 0; k < steps; k++) {
      // From the widest (faint) to the footprint (all layers stacked)
      const grow = spread * (1 - k / steps) ** 1.6;
      const w = (width + 2 * grow) * scale;
      const h = (depth + 2 * grow) * scale;
      ctx.beginPath();
      ctx.roundRect(
        (canvas.width - w) / 2,
        (canvas.height - h) / 2,
        w,
        h,
        grow * scale,
      );
      ctx.fill();
    }
  }
  const texture = new CanvasTexture(canvas);
  const mesh = new Mesh(
    new PlaneGeometry(planeW, planeD),
    new MeshBasicMaterial({
      map: texture,
      color: 0x000000,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.001;
  mesh.renderOrder = -1;
  // A shadow on the table, not part of the object: never outlined.
  mesh.userData.noOutline = true;
  return mesh;
}

/** Frees geometries and basic-material textures under `root`. */
export function disposeTree(root: Object3D): void {
  root.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
      if (node.material instanceof MeshBasicMaterial) {
        node.material.map?.dispose();
        node.material.dispose();
      }
    }
  });
}
