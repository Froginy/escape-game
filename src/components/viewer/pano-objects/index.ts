import type { events, Tooltip, Viewer } from "@photo-sphere-viewer/core";
import {
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  Object3D,
  ShadowMaterial,
  Vector3,
  VSMShadowMap,
} from "three";
import { loadEnvTexture } from "@/components/three/env-texture";
import type {
  GameStateSnapshot,
  PanoModelId,
  PlacedObject,
  SceneConfig,
  SceneLight,
} from "@/game/types";
import { createCanon } from "./canon";
import { createCarnet } from "./carnet";
import { createCoffret } from "./coffret";
import { createScanner } from "./scanner";
import type { PanoObject } from "./shared";

/** Objects that can be drawn in a panorama, by model id. */
const PANO_OBJECTS: Record<PanoModelId, () => PanoObject> = {
  coffret: createCoffret,
  "appareil-photo": createCanon,
  scanner: createScanner,
  carnet: createCarnet,
};

/** userData key marking meshes PSV should report enter/leave/click for. */
const USER_DATA_KEY = "placedObject";

type Rig = { group: Group; fill: HemisphereLight; dispose: () => void };
type Entry = { config: PlacedObject; object: PanoObject; rig: Rig };

const deg = (d = 0) => (d * Math.PI) / 180;

/** Direct light of an intensity-1 lamp; the env map adds the diffuse part. */
const DIRECT_INTENSITY = 1;
/** Half size (m) of the area covered by each shadow map, around the object. */
const SHADOW_AREA = 0.45;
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
 * Shows the scene's `placedObjects` in the viewer: hover highlight + tooltip,
 * click → `onSelect`. Call `show` when a node is displayed, `update` when the
 * game state changes.
 */
export function createPlacedObjects(
  viewer: Viewer,
  onSelect: (config: PlacedObject) => void,
) {
  let entries: Entry[] = [];
  let hovered: Entry | null = null;
  let tooltip: Tooltip | null = null;
  let generation = 0;

  viewer.observeObjects(USER_DATA_KEY);

  // Soft shadows (VSM: blurred, unlike PCF's few noisy samples). The panorama
  // itself uses basic materials and is not affected.
  viewer.renderer.setCustomRenderer((renderer) => {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = VSMShadowMap;
    return { render: (scene, camera) => renderer.render(scene, camera) };
  });

  const entryOf = (object: Object3D): Entry | undefined =>
    object.userData[USER_DATA_KEY] as Entry | undefined;

  const unhover = () => {
    if (!hovered) return;
    hovered.object.setHovered(false);
    hovered = null;
    tooltip?.hide();
    tooltip = null;
    viewer.setCursor(null);
    viewer.needsUpdate();
  };

  const onEnter = (e: events.ObjectEnterEvent) => {
    if (e.userDataKey !== USER_DATA_KEY) return;
    const entry = entryOf(e.object);
    if (!entry) return;
    unhover();
    hovered = entry;
    entry.object.setHovered(true);
    viewer.setCursor("pointer");
    tooltip = viewer.createTooltip({
      content: entry.config.label,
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
      const entry = entryOf(object);
      if (entry) {
        unhover();
        onSelect(entry.config);
        return;
      }
    }
  };

  viewer.addEventListener("enter-object", onEnter);
  viewer.addEventListener("hover-object", onHover);
  viewer.addEventListener("leave-object", onLeave);
  viewer.addEventListener("click", onClick);

  const clear = () => {
    generation++;
    unhover();
    for (const { object, rig } of entries) {
      viewer.renderer.removeObject(object.root);
      viewer.renderer.removeObject(rig.group);
      object.dispose();
      rig.dispose();
    }
    entries = [];
    viewer.needsUpdate();
  };

  return {
    /** Replaces the displayed objects by those of `scene`. */
    show(scene: SceneConfig, state: GameStateSnapshot, panoramaUrl: string) {
      clear();
      const current = generation;
      for (const config of scene.placedObjects ?? []) {
        const object = PANO_OBJECTS[config.model]();
        place(object.root, config, viewer);
        const rig = createRig(
          config,
          object.root.position,
          scene.lights ?? [],
          viewer,
        );
        const entry: Entry = { config, object, rig };
        object.root.traverse((node) => {
          node.userData[USER_DATA_KEY] = entry;
        });
        object.update(state);
        viewer.renderer.addObject(object.root);
        viewer.renderer.addObject(rig.group);
        entries.push(entry);
      }
      if (entries.length === 0) return;
      viewer.needsUpdate();
      loadEnvTexture(panoramaUrl)
        .then((texture) => {
          if (current !== generation) return;
          for (const { object, rig } of entries) {
            object.setEnvMap(texture);
            rig.fill.intensity = 0;
          }
          viewer.needsUpdate();
        })
        .catch(() => {
          // Lights alone are enough: keep the object without reflections.
        });
    },
    update(state: GameStateSnapshot) {
      for (const { object } of entries) object.update(state);
      viewer.needsUpdate();
    },
    /** Removes the objects (e.g. as soon as another panorama starts loading). */
    clear,
    dispose() {
      clear();
      viewer.removeEventListener("enter-object", onEnter);
      viewer.removeEventListener("hover-object", onHover);
      viewer.removeEventListener("leave-object", onLeave);
      viewer.removeEventListener("click", onClick);
      viewer.unobserveObjects(USER_DATA_KEY);
      viewer.renderer.setCustomRenderer(null);
    },
  };
}
