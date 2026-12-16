import type { events, Tooltip, Viewer } from "@photo-sphere-viewer/core";
import {
  type BufferGeometry,
  type Camera,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Light,
  type Material,
  Matrix4,
  Mesh,
  type MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  ShadowMaterial,
  Vector3,
  VSMShadowMap,
} from "three";
import { envTextureFrom, loadEnvTexture } from "@/components/three/env-texture";
import { visibleMarkers } from "@/game/store";
import type {
  GameStateSnapshot,
  PanoModelId,
  PlacedObject,
  SceneConfig,
  SceneLight,
  SceneMarker,
} from "@/game/types";
import {
  createScreenMesh,
  loadScreenTexture,
  screenTexture,
} from "../screen-image";
import { createBadgeStudio } from "./badge-studio";
import { createBadgeuse } from "./badgeuse";
import { createCanon } from "./canon";
import { createCarnet } from "./carnet";
import { createCoffre } from "./coffre";
import { createCoffret } from "./coffret";
import { createOutlineRenderer, type OutlineRenderer } from "./outline";
import { createScanner } from "./scanner";
import type { PanoObject } from "./shared";

/** A placed object taken out of the photo: pose in the camera's frame. */
export type LiftedObject = { matrix: number[]; vFov: number };

/** Objects that can be drawn in a panorama, by model id. */
const PANO_OBJECTS: Record<PanoModelId, () => PanoObject> = {
  coffret: createCoffret,
  "appareil-photo": createCanon,
  scanner: createScanner,
  carnet: createCarnet,
  coffre: createCoffre,
  badgeuse: createBadgeuse,
  "badge-studio": createBadgeStudio,
};

/** userData key marking meshes PSV should report enter/leave/click for. */
const USER_DATA_KEY = "placedObject";

type Rig = { group: Group; fill: HemisphereLight; dispose: () => void };
type Entry = {
  config: PlacedObject;
  object: PanoObject;
  rig: Rig;
  /** Its meshes to outline (not its contact shadow) */
  outline: Object3D[];
};
type Plaque = Mesh<BufferGeometry, MeshBasicMaterial>;
/** What the pointer can hover and click: an object or an image plaque. */
type Pickable = {
  label: string;
  /** Meshes outlined while hovered (the objects; not the plaques) */
  outline?: Object3D[];
  setHovered: (hovered: boolean) => void;
  select: () => void;
};
/** Game state the objects and plaques depend on. */
type PanoState = GameStateSnapshot & Parameters<typeof visibleMarkers>[1];

const deg = (d = 0) => (d * Math.PI) / 180;

/** Direct light of an intensity-1 lamp; the env map adds the diffuse part. */
const DIRECT_INTENSITY = 1;
/** Half size (m) of the area covered by each shadow map, around the object. */
const SHADOW_AREA = 0.45;
/**
 * Outline of the clickable objects (OutlinePass edge strength): they breathe
 * together, a soft swell every PULSE_MS, and the hovered one gets a clear
 * outline. Without animations (prefers-reduced-motion): a steady faint one.
 */
const PULSE_MS = 3000;
const PULSE_PEAK = 3.2;
/** Share of the period spent swelling; the rest is still (no rendering). */
const PULSE_SHARE = 0.6;
const HOVER_OUTLINE = 4;
const STEADY_OUTLINE = 1.2;

/** Typical height (m) of a placed object: sets how wide the penumbra gets. */
const OCCLUDER_HEIGHT = 0.15;
/** VSM blur radius (texels) aimed for; the map resolution adapts to it. */
const BLUR_TEXELS = 12;

/**
 * Shadow-map resolution and blur for a lamp. The penumbra width grows with
 * the lamp size and with the distance from the object's top to where its
 * shadow lands (long for a low source like a window):
 *   penumbra ≈ size × (height / sin(elevation)) / lampDistance.
 * A big penumbra gets a small map blurred a lot, a small one a sharp map.
 */
function shadowQuality(size: number, lamp: Vector3, base: Vector3) {
  const distance = lamp.distanceTo(base);
  const elevation = Math.asin(
    Math.min(1, Math.max(0.05, (lamp.y - base.y) / distance)),
  );
  const penumbra = (size * (OCCLUDER_HEIGHT / Math.sin(elevation))) / distance;
  const wanted = (2 * SHADOW_AREA * BLUR_TEXELS) / Math.max(penumbra, 1e-3);
  const mapSize = Math.min(
    1024,
    Math.max(64, 2 ** Math.round(Math.log2(wanted))),
  );
  const texel = (2 * SHADOW_AREA) / mapSize;
  return {
    distance,
    mapSize,
    radius: Math.min(24, Math.max(1, penumbra / texel)),
  };
}

function lampPosition(light: SceneLight, viewer: Viewer): Vector3 {
  const direction = viewer.dataHelper.sphericalCoordsToVector3(
    { yaw: deg(light.yaw), pitch: deg(light.pitch) },
    new Vector3(),
    1,
  );
  // direction.y > 0 (validated pitch > 0): stretch the ray up to the ceiling.
  return direction.multiplyScalar(light.height / direction.y);
}

/**
 * Lights one placed object like the photo: one directional light per lamp of
 * the scene, from the lamp's real position toward the object, casting a soft
 * shadow onto an invisible disc (the supporting surface) that only shows
 * shadows. Each light gets its own shadow map, framed on this object.
 */
function createRig(
  config: PlacedObject,
  base: Vector3,
  lights: readonly SceneLight[],
  viewer: Viewer,
): Rig {
  const group = new Group();
  const target = new Object3D();
  target.position.copy(base);
  group.add(target);

  // Fill light until the environment map (the panorama itself) is loaded.
  const fill = new HemisphereLight("#fff8ee", "#6b5a48", 1);
  group.add(fill);

  const strongest = Math.max(0, ...lights.map((l) => l.intensity));
  const directionals: DirectionalLight[] = [];
  for (const light of lights) {
    const lamp = lampPosition(light, viewer);
    const directional = new DirectionalLight(
      light.color ?? "#fff4e6",
      light.intensity * DIRECT_INTENSITY,
    );
    directional.position.copy(lamp);
    directional.target = target;
    directional.castShadow = true;

    const { shadow } = directional;
    const { distance, mapSize, radius } = shadowQuality(
      light.size ?? 0.1,
      lamp,
      base,
    );
    shadow.mapSize.set(mapSize, mapSize);
    shadow.radius = radius;
    Object.assign(shadow.camera, {
      left: -SHADOW_AREA,
      right: SHADOW_AREA,
      top: SHADOW_AREA,
      bottom: -SHADOW_AREA,
      near: Math.max(0.05, distance - 1),
      far: distance + 1,
    });
    shadow.camera.updateProjectionMatrix();
    // A weak lamp leaves a light shadow (the others still light that spot).
    shadow.intensity = light.intensity / strongest;
    shadow.blurSamples = 16;
    shadow.bias = -0.0005;
    group.add(directional);
    directionals.push(directional);
  }

  let catcher: Mesh<CircleGeometry, ShadowMaterial> | null = null;
  if (config.surfaceRadius && lights.length > 0) {
    catcher = new Mesh(
      new CircleGeometry(config.surfaceRadius, 64),
      new ShadowMaterial({ opacity: 0.5, depthWrite: false }),
    );
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.copy(base);
    catcher.position.y += 0.0005;
    catcher.receiveShadow = true;
    // Drawn before the object, like the surface it stands for.
    catcher.renderOrder = -2;
    group.add(catcher);
  }

  return {
    group,
    fill,
    dispose() {
      for (const directional of directionals) directional.dispose();
      catcher?.geometry.dispose();
      catcher?.material.dispose();
    },
  };
}

/**
 * Puts the base of the object on the horizontal surface seen at (yaw, pitch),
 * `cameraHeight` meters below the camera, front turned toward the camera.
 */
function place(root: Object3D, config: PlacedObject, viewer: Viewer): void {
  const direction = viewer.dataHelper.sphericalCoordsToVector3(
    { yaw: deg(config.yaw), pitch: deg(config.pitch) },
    new Vector3(),
    1,
  );
  // direction.y < 0 (validated pitch < 0): stretch the ray down to the surface.
  root.position.copy(
    direction.multiplyScalar(config.cameraHeight / -direction.y),
  );
  root.rotation.set(
    0,
    Math.atan2(-root.position.x, -root.position.z) + deg(config.rotation),
    0,
  );
  root.scale.setScalar(config.scale ?? 1);
}

/**
 * Prepares a group for fading: every material becomes "transparent" once and
 * for all (toggling it later would recompile shaders mid-fade: a hitch), with
 * its own opacity kept as the full value. Lights fade too, so the two rooms'
 * lamps do not add up during the cross-fade.
 */
function prepareFade(group: Group): void {
  group.traverse((node) => {
    if (node instanceof Light) {
      node.userData.fullIntensity ??= node.intensity;
      return;
    }
    if (!(node instanceof Mesh)) return;
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const material of materials as Material[]) {
      if (material.userData.fullOpacity === undefined) {
        material.userData.fullOpacity = material.opacity;
        material.transparent = true;
      }
    }
  });
}

/** Kept visible at 0: still rendered, so its shaders compile before the fade. */
function setOpacity(group: Group, value: number): void {
  group.traverse((node) => {
    if (node instanceof Light) {
      if (node.userData.fullIntensity !== undefined) {
        node.intensity = node.userData.fullIntensity * value;
      }
      return;
    }
    if (!(node instanceof Mesh)) return;
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const material of materials as Material[]) {
      if (material.userData.fullOpacity !== undefined) {
        material.opacity = material.userData.fullOpacity * value;
      }
    }
  });
}

/**
 * Shows the scene's `placedObjects` and the image plaques of its markers
 * (`screen`) in the viewer: hover highlight + tooltip, click → `onObject` /
 * `onScreen`. Call `show` when a panorama is loaded, `update` when the game
 * state changes.
 */
export function createPlacedObjects(
  viewer: Viewer,
  handlers: {
    /**
     * `lift` takes the object out of the photo for a flight: hides it and
     * returns its pose in the camera's frame (null before the first render).
     */
    onObject: (config: PlacedObject, lift: () => LiftedObject | null) => void;
    onScreen: (marker: SceneMarker) => void;
  },
) {
  /** Camera of the last render (PSV keeps its own private). */
  let lastCamera: Camera | null = null;
  let hovered: Pickable | null = null;
  let tooltip: Tooltip | null = null;
  let generation = 0;

  viewer.observeObjects(USER_DATA_KEY);

  // Soft shadows (VSM: blurred, unlike PCF's few noisy samples). The panorama
  // itself uses basic materials and is not affected.
  // The outline of the clickable objects is drawn over the render (outline.ts).
  let outliner: OutlineRenderer | null = null;
  viewer.renderer.setCustomRenderer((renderer) => {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = VSMShadowMap;
    outliner?.dispose();
    const created = createOutlineRenderer(renderer);
    outliner = created;
    return {
      render: (scene, camera) => {
        lastCamera = camera;
        created.render(scene, camera);
      },
    };
  });

  const pickOf = (object: Object3D): Pickable | undefined =>
    object.userData[USER_DATA_KEY] as Pickable | undefined;

  const unhover = () => {
    if (!hovered) return;
    hovered.setHovered(false);
    hovered = null;
    tooltip?.hide();
    tooltip = null;
    viewer.setCursor(null);
    viewer.needsUpdate();
  };

  const onEnter = (e: events.ObjectEnterEvent) => {
    if (e.userDataKey !== USER_DATA_KEY) return;
    const pick = pickOf(e.object);
    if (!pick) return;
    unhover();
    hovered = pick;
    pick.setHovered(true);
    viewer.setCursor("pointer");
    tooltip = viewer.createTooltip({
      content: pick.label,
      left: e.viewerPoint.x,
      top: e.viewerPoint.y - 12,
      position: ["top", "center"],
    });
    viewer.needsUpdate();
  };

  const onHover = (e: events.ObjectHoverEvent) => {
    if (e.userDataKey !== USER_DATA_KEY || !tooltip) return;
    tooltip.move({
      left: e.viewerPoint.x,
      top: e.viewerPoint.y - 12,
      position: ["top", "center"],
    });
  };

  const onLeave = (e: events.ObjectLeaveEvent) => {
    if (e.userDataKey === USER_DATA_KEY) unhover();
  };

  const onClick = (e: events.ClickEvent) => {
    if (e.data.rightclick) return;
    for (const object of e.data.objects) {
      const pick = pickOf(object);
      if (pick) {
        unhover();
        pick.select();
        return;
      }
    }
  };

  // Outlines: the hovered object, otherwise every object of the room once
  // its fade is over, breathing (a swell, then a still moment). Renders again only when they change.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let outlineFrame = 0;
  let shown: Object3D[] = [];
  let shownStrength = 0;
  const tickOutline = (now: number) => {
    outlineFrame = requestAnimationFrame(tickOutline);
    let objects: Object3D[] = [];
    let strength = 0;
    if (hovered?.outline) {
      objects = hovered.outline;
      strength = HOVER_OUTLINE;
    } else if (current && !leaving && current.opacity >= 1) {
      objects = current.entries.flatMap((entry) => entry.outline);
      const phase = (now % PULSE_MS) / PULSE_MS;
      strength = still.matches
        ? STEADY_OUTLINE
        : phase < PULSE_SHARE
          ? PULSE_PEAK * Math.sin((phase / PULSE_SHARE) * Math.PI) ** 2
          : 0;
    }
    const same =
      objects.length === shown.length &&
      objects.every((object, i) => object === shown[i]);
    if (same && Math.abs(strength - shownStrength) < 0.01) return;
    shown = objects;
    shownStrength = strength;
    outliner?.set(objects, strength);
    viewer.needsUpdate();
  };
  outlineFrame = requestAnimationFrame(tickOutline);

  viewer.addEventListener("enter-object", onEnter);
  viewer.addEventListener("hover-object", onHover);
  viewer.addEventListener("leave-object", onLeave);
  viewer.addEventListener("click", onClick);

  /**
   * Objects and plaques of one panorama, in one group (turned during a
   * cross-fade). `opacity`: where its fade is.
   */
  type Batch = {
    scene: SceneConfig;
    group: Group;
    entries: Entry[];
    plaques: Map<string, Plaque>;
    opacity: number;
  };
  let current: Batch | null = null;
  /** The previous panorama's objects, fading out. */
  let leaving: Batch | null = null;
  let fadeFrame = 0;
  let fadeTimeout = 0;

  const fade = (batch: Batch | null, value: number) => {
    if (!batch) return;
    batch.opacity = value;
    setOpacity(batch.group, value);
  };

  /** The texture stays: shared by every plaque of the same image. */
  const disposePlaque = (plaque: Plaque) => {
    plaque.userData.disposed = true;
    plaque.geometry.dispose();
    plaque.material.dispose();
  };

  const disposeBatch = (batch: Batch | null) => {
    if (!batch) return;
    viewer.renderer.removeObject(batch.group);
    for (const { object, rig } of batch.entries) {
      object.dispose();
      rig.dispose();
    }
    for (const plaque of batch.plaques.values()) disposePlaque(plaque);
  };

  const createPlaque = (
    marker: SceneMarker,
    screen: NonNullable<SceneMarker["screen"]>,
    opacity: number,
  ): Plaque | null => {
    const rays = screen.corners.map(({ yaw, pitch }) =>
      viewer.dataHelper.sphericalCoordsToVector3(
        { yaw: deg(yaw), pitch: deg(pitch) },
        new Vector3(),
        1,
      ),
    );
    const texture = screenTexture(screen.image);
    const plaque = createScreenMesh(rays, texture);
    if (!plaque) return null;
    // Under the objects: a plaque lies on a wall, behind them.
    plaque.renderOrder = -3;
    const full = screen.opacity ?? 1;
    plaque.material.userData.fullOpacity = full;
    plaque.material.opacity = full * opacity;
    const pick: Pickable = {
      label: marker.label,
      setHovered: () => {},
      select: () => handlers.onScreen(marker),
    };
    plaque.userData[USER_DATA_KEY] = pick;
    if (!texture) {
      // Normally preloaded (see preloadScreens): shown once it arrives.
      plaque.visible = false;
      loadScreenTexture(screen.image)
        .then((loaded) => {
          if (plaque.userData.disposed) return;
          plaque.material.map = loaded;
          plaque.material.needsUpdate = true;
          plaque.visible = true;
          viewer.needsUpdate();
        })
        .catch(() => {});
    }
    return plaque;
  };

  /** Plaques of the markers visible in `state`: adds and removes. */
  const syncPlaques = (batch: Batch, state: PanoState) => {
    const wanted = visibleMarkers(batch.scene, state).filter((m) => m.screen);
    const ids = new Set(wanted.map((m) => m.id));
    for (const [id, plaque] of batch.plaques) {
      if (ids.has(id)) continue;
      batch.group.remove(plaque);
      disposePlaque(plaque);
      batch.plaques.delete(id);
    }
    for (const marker of wanted) {
      if (!marker.screen || batch.plaques.has(marker.id)) continue;
      const plaque = createPlaque(marker, marker.screen, batch.opacity);
      if (!plaque) continue;
      batch.group.add(plaque);
      batch.plaques.set(marker.id, plaque);
    }
  };

  const stopFade = () => {
    clearTimeout(fadeTimeout);
    fadeTimeout = 0;
    cancelAnimationFrame(fadeFrame);
    fadeFrame = 0;
  };

  const clear = () => {
    generation++;
    stopFade();
    unhover();
    disposeBatch(leaving);
    disposeBatch(current);
    leaving = null;
    current = null;
    viewer.needsUpdate();
  };

  /** Settles the cross-fade: the new objects in place, fully shown. */
  const settle = (completed: boolean) => {
    stopFade();
    if (!completed && leaving) {
      // Fade cancelled (another node was clicked): the old panorama stays.
      disposeBatch(current);
      current = leaving;
    } else {
      disposeBatch(leaving);
    }
    leaving = null;
    if (current) {
      current.group.rotation.set(0, 0, 0);
      fade(current, 1);
    }
    viewer.needsUpdate();
  };

  return {
    /**
     * Creates the objects and plaques of `scene` (invisible until `fadeIn`
     * or `settle`); those shown so far start leaving. `panoramaTexture`: the
     * texture the viewer decoded, for an immediate environment map.
     */
    show(
      scene: SceneConfig,
      state: PanoState,
      panoramaUrl: string,
      panoramaTexture: unknown,
    ) {
      generation++;
      stopFade();
      unhover();
      disposeBatch(leaving);
      leaving = current;
      current = null;
      const configs = scene.placedObjects ?? [];

      const current_ = generation;
      const image =
        configs.length > 0 &&
        panoramaTexture &&
        typeof panoramaTexture === "object"
          ? (panoramaTexture as { image?: unknown }).image
          : null;
      const env = image ? envTextureFrom(panoramaUrl, image) : null;
      const group = new Group();
      const batch: Batch = {
        scene,
        group,
        entries: [],
        plaques: new Map(),
        opacity: 0,
      };
      for (const config of configs) {
        const object = PANO_OBJECTS[config.model]();
        place(object.root, config, viewer);
        const rig = createRig(
          config,
          object.root.position,
          scene.lights ?? [],
          viewer,
        );
        const outline: Object3D[] = [];
        object.root.traverse((node) => {
          if (node instanceof Mesh && !node.userData.noOutline) {
            outline.push(node);
          }
        });
        const entry: Entry = { config, object, rig, outline };
        const pick: Pickable = {
          label: config.label,
          outline,
          setHovered: (on) => object.setHovered(on),
          select: () =>
            handlers.onObject(config, () => {
              if (!(lastCamera instanceof PerspectiveCamera)) return null;
              object.root.updateWorldMatrix(true, false);
              const matrix = new Matrix4().multiplyMatrices(
                lastCamera.matrixWorldInverse,
                object.root.matrixWorld,
              );
              object.root.visible = false;
              unhover();
              viewer.needsUpdate();
              return { matrix: matrix.toArray(), vFov: lastCamera.fov };
            }),
        };
        object.root.traverse((node) => {
          node.userData[USER_DATA_KEY] = pick;
        });
        object.update(state);
        if (env) {
          object.setEnvMap(env);
          rig.fill.intensity = 0;
        }
        group.add(object.root, rig.group);
        batch.entries.push(entry);
      }
      syncPlaques(batch, state);
      // Drawn after the panoramas: the objects are "transparent" (to fade),
      // and the photo fading in, a sphere centred on the camera, would
      // otherwise be sorted in front of them and cover them. three.js takes
      // the order of the nearest Group, so every group gets it.
      group.traverse((node) => {
        if (node instanceof Group) node.renderOrder = 1;
      });
      prepareFade(group);
      fade(batch, 0);
      // Added now: PSV renders the scene once before the fade starts, which
      // compiles the shaders and the shadow maps out of sight.
      viewer.renderer.addObject(group);
      current = batch;
      if (env || configs.length === 0) return;
      loadEnvTexture(panoramaUrl)
        .then((texture) => {
          if (current_ !== generation) return;
          for (const { object, rig } of batch.entries) {
            object.setEnvMap(texture);
            rig.fill.intensity = 0;
            rig.fill.userData.fullIntensity = 0;
          }
          viewer.needsUpdate();
        })
        .catch(() => {
          // Lights alone are enough: keep the object without reflections.
        });
    },
    /**
     * The cross-fade starts: turn the new objects like PSV turns the new
     * photo (`position`: where the camera goes once the fade is done), and
     * fade them in while the old ones fade out.
     */
    fadeIn(
      position: { yaw: number; pitch: number } | null,
      durationMs: number,
    ) {
      stopFade();
      if (current && position) {
        const from = viewer.getPosition();
        const up = new Vector3(0, 1, 0);
        const { group } = current;
        group.rotation.set(0, 0, 0);
        group.rotateOnWorldAxis(up, position.yaw - from.yaw);
        const forward = viewer.dataHelper.sphericalCoordsToVector3(
          from,
          new Vector3(),
          1,
        );
        const horizontal = up.clone().cross(forward).normalize();
        group.rotateOnWorldAxis(horizontal, position.pitch - from.pitch);
      }
      // Started exactly like PSV's own fade (Animation): after a timeout,
      // timed from the first frame. PSV first uploads the new photo to the
      // GPU (a long, blocking "warm-up" render) right after this event:
      // timed from now, the objects and posters would be half shown before
      // the photo even starts to appear.
      let start = -1;
      const step = (now: number) => {
        if (start < 0) start = now;
        const t = Math.min(1, (now - start) / durationMs);
        // inOutCubic, like PSV's fade.
        const k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        fade(current, k);
        fade(leaving, 1 - k);
        viewer.needsUpdate();
        fadeFrame = t < 1 ? requestAnimationFrame(step) : 0;
      };
      fadeTimeout = window.setTimeout(() => {
        fadeTimeout = 0;
        fadeFrame = requestAnimationFrame(step);
      }, 0);
    },
    settle,
    update(state: PanoState) {
      if (current) {
        for (const { object } of current.entries) object.update(state);
        syncPlaques(current, state);
      }
      viewer.needsUpdate();
    },
    /** Removes the objects (e.g. as soon as another panorama starts loading). */
    clear,
    dispose() {
      clear();
      cancelAnimationFrame(outlineFrame);
      outliner?.dispose();
      outliner = null;
      viewer.removeEventListener("enter-object", onEnter);
      viewer.removeEventListener("hover-object", onHover);
      viewer.removeEventListener("leave-object", onLeave);
      viewer.removeEventListener("click", onClick);
      viewer.unobserveObjects(USER_DATA_KEY);
      viewer.renderer.setCustomRenderer(null);
    },
  };
}
