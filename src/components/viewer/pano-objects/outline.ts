import {
  type Camera,
  Color,
  HalfFloatType,
  type Object3D,
  type Scene,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";

/*
 * Golden outline around the clickable 3D objects of the panorama (three's
 * OutlinePass, drawn over PSV's render). Only used while an outline shows:
 * otherwise the scene is rendered directly, at no extra cost.
 */

/** Outline color, as stored in the frame (PSV writes the pixels untouched). */
const GOLD = new Color(1, 0.8, 0.42);

/**
 * OutlinePass renders the scene twice more (depth, mask): without this the
 * shadow maps would be redrawn each time, for nothing.
 */
class OutlineOnlyPass extends OutlinePass {
  override render(
    ...args: Parameters<OutlinePass["render"]>
  ): ReturnType<OutlinePass["render"]> {
    const [renderer] = args;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    super.render(...args);
    renderer.shadowMap.autoUpdate = auto;
  }
}

export type OutlineRenderer = {
  /** What to outline at the next render, and how strongly (0: nothing). */
  set(objects: readonly Object3D[], strength: number): void;
  render(scene: Object3D, camera: Camera): void;
  dispose(): void;
};

export function createOutlineRenderer(
  renderer: WebGLRenderer,
): OutlineRenderer {
  let selected: Object3D[] = [];
  let strength = 0;
  let pipeline: {
    composer: EffectComposer;
    outline: OutlinePass;
    size: Vector2;
    pixelRatio: number;
  } | null = null;
  const size = new Vector2();

  /** Built on the first outline, with PSV's scene and camera. */
  const getPipeline = (scene: Scene, camera: Camera) => {
    if (pipeline) return pipeline;
    renderer.getSize(size);
    const pixelRatio = renderer.getPixelRatio();
    // Multisampled like the screen: object edges stay smooth.
    const target = new WebGLRenderTarget(
      size.x * pixelRatio,
      size.y * pixelRatio,
      { type: HalfFloatType, samples: 4 },
    );
    const composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    const outline = new OutlineOnlyPass(size.clone(), scene, camera);
    outline.visibleEdgeColor.copy(GOLD);
    // Same color for parts the pass believes hidden: its depth test against
    // the panorama sphere is not reliable here, and nothing hides our objects.
    outline.hiddenEdgeColor.copy(GOLD);
    outline.edgeThickness = 1.5;
    outline.edgeGlow = 0.4;
    composer.addPass(outline);
    pipeline = { composer, outline, size: size.clone(), pixelRatio };
    return pipeline;
  };

  return {
    set(objects, value) {
      selected = [...objects];
      strength = value;
    },
    render(scene, camera) {
      if (
        selected.length === 0 ||
        strength <= 0.01 ||
        !(scene as Scene).isScene
      ) {
        renderer.render(scene, camera);
        return;
      }
      const p = getPipeline(scene as Scene, camera);
      renderer.getSize(size);
      const pixelRatio = renderer.getPixelRatio();
      if (pixelRatio !== p.pixelRatio) {
        p.pixelRatio = pixelRatio;
        p.composer.setPixelRatio(pixelRatio);
      }
      if (!size.equals(p.size)) {
        p.size.copy(size);
        p.composer.setSize(size.x, size.y);
      }
      p.outline.selectedObjects = selected;
      p.outline.edgeStrength = strength;
      p.composer.render();
    },
    dispose() {
      pipeline?.composer.dispose();
      pipeline?.outline.dispose();
      pipeline = null;
    },
  };
}
