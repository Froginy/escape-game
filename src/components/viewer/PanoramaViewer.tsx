"use client";

/*
 * Photo Sphere Viewer wrapper. Reads `window` at import time: load it only
 * through next/dynamic with `ssr: false` (see components/Game.tsx).
 */
import "@photo-sphere-viewer/core/index.css";
import "@photo-sphere-viewer/markers-plugin/index.css";
import "@photo-sphere-viewer/virtual-tour-plugin/index.css";

import { Viewer } from "@photo-sphere-viewer/core";
import {
  type MarkerConfig,
  MarkersPlugin,
} from "@photo-sphere-viewer/markers-plugin";
import {
  type VirtualTourNode,
  VirtualTourPlugin,
} from "@photo-sphere-viewer/virtual-tour-plugin";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { runMarkerAction } from "@/game/actions";
import { getPanoQuality, type PanoQuality, panoUrl } from "@/game/assets";
import { primeAudio } from "@/game/audio";
import { evaluate } from "@/game/conditions";
import { FLYING_ITEMS } from "@/game/items";
import { getScene, SCENES } from "@/game/scenes";
import { type ScreenOrigin, setScreenOrigin } from "@/game/screen-origin";
import { resolvePanorama, useGameStore, visibleMarkers } from "@/game/store";
import type { SceneConfig, SceneLink, SceneMarker } from "@/game/types";
import { createPlacedObjects } from "./pano-objects";
import { loadScreenTexture } from "./screen-image";

const EditModeOverlay = dynamic(() => import("./EditModeOverlay"), {
  ssr: false,
});

const deg = (d = 0) => (d * Math.PI) / 180;

/** Cross-fade between two panoramas (ms); the 3D objects fade with it. */
const TRANSITION_MS = 700;

function createArrow(): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = '<img src="/ui/arrow.svg" alt="Se déplacer" />';
  return button;
}

/** Locked door: a padlock in place of the arrow. */
function createLock(): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = '<img src="/ui/lock.svg" alt="Fermé à clé" />';
  return button;
}

type Snapshot = ReturnType<typeof useGameStore.getState>;

/** Whether a link is still locked (padlock, message on click). */
function isLocked(link: SceneLink, state: Snapshot): boolean {
  return !!link.locked && !evaluate(link.locked.until, state);
}

/** Lock state of a scene's links, to update the node when it changes. */
function lockKey(scene: SceneConfig, state: Snapshot): string {
  return scene.links.map((link) => (isLocked(link, state) ? 1 : 0)).join("");
}

function toLinks(scene: SceneConfig, state: Snapshot) {
  return scene.links.map((link) => ({
    nodeId: link.to,
    position: { yaw: deg(link.yaw), pitch: deg(link.pitch) },
    ...(isLocked(link, state) && {
      arrowStyle: {
        element: createLock,
        className: "tour-arrow tour-arrow--locked",
        size: { width: 68, height: 68 },
      },
    }),
  }));
}

function toNode(
  scene: SceneConfig,
  state: Snapshot,
  quality: PanoQuality,
): VirtualTourNode {
  const correction = scene.sphereCorrection;
  return {
    id: scene.id,
    name: scene.name,
    panorama: panoUrl(resolvePanorama(scene, state), quality),
    sphereCorrection: correction
      ? {
          pan: deg(correction.pan),
          tilt: deg(correction.tilt),
          roll: deg(correction.roll),
        }
      : undefined,
    links: toLinks(scene, state),
  };
}

/**
 * Hotspots (round icons, HTML) of the scene's visible markers. The `screen`
 * image plaques are drawn with the 3D objects (pano-objects), to fade with
 * the photo: the virtual tour wipes the markers as soon as a link is clicked.
 */
function toMarkers(scene: SceneConfig, state: Snapshot): MarkerConfig[] {
  return visibleMarkers(scene, state).flatMap((marker) => {
    if (marker.hotspot === false) return [];
    const hotspot: MarkerConfig = {
      id: marker.id,
      position: { yaw: deg(marker.yaw), pitch: deg(marker.pitch) },
      html: '<img src="/ui/hotspot.svg" alt="" />',
      className: `hotspot hotspot--${marker.icon ?? "info"}`,
      size: { width: 72, height: 72 },
      anchor: "center center",
      tooltip: marker.label,
      data: marker.id,
    };
    return [hotspot];
  });
}

/**
 * Where to look when entering `toId` from `fromId`: the link's `arrival` if
 * set, otherwise away from the link that leads back, so the player keeps
 * facing the way they were walking. Without a link back, PSV keeps its
 * default (the clicked link's direction).
 */
function arrivalView(toId: string, fromId?: string) {
  if (!fromId) return {};
  const used = getScene(fromId).links.find((link) => link.to === toId);
  if (used?.arrival) {
    return {
      rotateTo: { yaw: deg(used.arrival.yaw), pitch: deg(used.arrival.pitch) },
    };
  }
  const back = getScene(toId).links.find((link) => link.to === fromId);
  if (!back) return {};
  const yaw = ((back.yaw + 360) % 360) - 180; // opposite direction, in ]-180, 180]
  return { rotateTo: { yaw: deg(yaw), pitch: 0 } };
}

/**
 * Creates the viewer and wires it to the store. Returns a disposer.
 */
function createViewer(
  container: HTMLElement,
  startView?: { yaw: number; pitch: number },
): {
  instance: Viewer;
  dispose: () => void;
} {
  const quality = getPanoQuality();
  const initial = useGameStore.getState();
  const startScene = getScene(initial.sceneId);
  const view = startView ?? startScene.defaultView;
  // Panorama currently assigned to each node, to detect variant changes.
  const assigned = new Map(
    SCENES.map((scene) => [scene.id, resolvePanorama(scene, initial)]),
  );

  const instance = new Viewer({
    container,
    loadingTxt: "Chargement…",
    // The empty caption pushes fullscreen to the right, around the inventory.
    navbar: ["zoom", "caption", "fullscreen"],
    defaultYaw: deg(view?.yaw),
    defaultPitch: deg(view?.pitch),
    touchmoveTwoFingers: false,
    mousewheelCtrlKey: false,
    plugins: [
      MarkersPlugin,
      VirtualTourPlugin.withConfig({
        positionMode: "manual",
        renderMode: "3d",
        arrowStyle: {
          element: createArrow,
          className: "tour-arrow",
          size: { width: 68, height: 68 },
        },
        nodes: SCENES.map((scene) => toNode(scene, initial, quality)),
        startNodeId: startScene.id,
        // Preloads only the panoramas linked to the current node.
        preload: true,
        // Plain cross-fade, no camera spin: with rotation off, PSV pre-rotates
        // the new panorama so it fades in aligned with the current view, then
        // sets the arrival direction (rotateTo) once the fade is done.
        transitionOptions: (toNode, fromNode) => ({
          showLoader: true,
          speed: TRANSITION_MS,
          effect: "fade",
          rotation: false,
          ...arrivalView(toNode.id, fromNode?.id),
        }),
      }),
    ],
  });

  const markers = instance.getPlugin<MarkersPlugin>(MarkersPlugin);
  const tour = instance.getPlugin<VirtualTourPlugin>(VirtualTourPlugin);

  // Every arrow click goes through setCurrentNode: a locked door stops there
  // and says why (the plugin has no hook to cancel a link).
  const goTo = tour.setCurrentNode.bind(tour);
  tour.setCurrentNode = ((nodeId, options, fromLink) => {
    const current = tour.getCurrentNode();
    const link =
      fromLink && current
        ? getScene(current.id).links.find((l) => l.to === nodeId)
        : undefined;
    const state = useGameStore.getState();
    if (link?.locked && isLocked(link, state)) {
      state.showMessage(link.locked.message);
      return Promise.resolve(false);
    }
    return goTo(nodeId, options, fromLink);
  }) as typeof tour.setCurrentNode;
  const locks = new Map(
    SCENES.map((scene) => [scene.id, lockKey(scene, initial)]),
  );

  /** Clicked marker (hotspot or image plaque). */
  function selectMarker(config: SceneMarker) {
    // A screen in the photo: remember where, its window starts from there.
    const box = instance.container.getBoundingClientRect();
    const corners = config.screen?.corners.map(({ yaw, pitch }) => {
      const p = instance.dataHelper.sphericalCoordsToViewerCoords({
        yaw: deg(yaw),
        pitch: deg(pitch),
      });
      return { x: box.left + p.x, y: box.top + p.y };
    });
    setScreenOrigin(
      corners?.length === 4
        ? {
            corners: corners as ScreenOrigin["corners"],
            vFov: instance.state.vFov,
            pitch: (instance.getPosition().pitch * 180) / Math.PI,
          }
        : null,
    );
    runMarkerAction(config.action);
  }

  const placed = createPlacedObjects(instance, {
    onObject: (config, lift) => {
      const { action } = config;
      // A small item comes to the player before going in the inventory.
      if (action.type === "pickup" && FLYING_ITEMS.has(action.itemId)) {
        const lifted = lift();
        const node = tour.getCurrentNode();
        if (lifted && node) {
          primeAudio();
          const state = useGameStore.getState();
          state.startFlight({
            itemId: action.itemId,
            ...lifted,
            envUrl: panoUrl(resolvePanorama(getScene(node.id), state), quality),
          });
          return;
        }
      }
      runMarkerAction(action);
    },
    onScreen: selectMarker,
  });
  // The plaque images of every scene, small: ready before entering a room.
  for (const scene of SCENES) {
    for (const marker of scene.markers) {
      if (marker.screen) loadScreenTexture(marker.screen.image).catch(() => {});
    }
  }

  // 3D objects belong to one panorama. Those of the next node are created as
  // soon as its photo is loaded, just before the cross-fade, and fade in with
  // it (turned like the photo during the fade); the old ones fade out.
  // `before-animate` follows `panorama-loaded` synchronously when there is a
  // fade: without one (first panorama), they show at once.
  let fadePending = false;
  instance.addEventListener("panorama-loaded", ({ data }) => {
    const loading = (tour as unknown as { state?: { loadingNode?: string } })
      .state?.loadingNode;
    const id = loading ?? tour.getCurrentNode()?.id;
    if (!id) return;
    const scene = getScene(id);
    const state = useGameStore.getState();
    const url = panoUrl(resolvePanorama(scene, state), quality);
    placed.show(scene, state, url, data.texture);
    fadePending = true;
    queueMicrotask(() => {
      if (!fadePending) return;
      fadePending = false;
      placed.settle(true);
    });
  });
  instance.addEventListener("before-animate", ({ position }) => {
    if (!fadePending) return;
    fadePending = false;
    placed.fadeIn(position ?? null, TRANSITION_MS);
  });
  instance.addEventListener("transition-done", ({ completed }) =>
    placed.settle(completed),
  );

  /**
   * Adds the missing hotspots and removes the extra ones; the others stay
   * as they are (recreating them all would restart their fade-in).
   */
  function syncMarkers(list: MarkerConfig[]) {
    const wanted = new Set(list.map((m) => m.id));
    const existing = new Set(markers.getMarkers().map((m) => m.id));
    for (const id of existing) {
      if (!wanted.has(id)) markers.removeMarker(id);
    }
    for (const config of list) {
      if (!existing.has(config.id)) markers.addMarker(config);
    }
  }

  tour.addEventListener("node-changed", ({ node }) => {
    const state = useGameStore.getState();
    if (state.sceneId !== node.id) state.setScene(node.id);
    syncMarkers(toMarkers(getScene(node.id), state));
  });

  markers.addEventListener("select-marker", ({ marker }) => {
    const node = tour.getCurrentNode();
    if (!node) return;
    const config = getScene(node.id).markers.find((m) => m.id === marker.data);
    if (config) selectMarker(config);
  });

  const unsubscribe = useGameStore.subscribe((state, prev) => {
    if (
      state.flags === prev.flags &&
      state.inventory === prev.inventory &&
      state.pickedUp === prev.pickedUp
    ) {
      return;
    }
    for (const scene of SCENES) {
      const panorama = resolvePanorama(scene, state);
      if (assigned.get(scene.id) !== panorama) {
        assigned.set(scene.id, panorama);
        // Reloads the panorama (with a fade) if it is the current node.
        tour.updateNode({
          id: scene.id,
          panorama: panoUrl(panorama, quality),
        });
      }
    }
    // Doors unlocked by the badge or the keys: arrows instead of padlocks.
    for (const scene of SCENES) {
      const key = lockKey(scene, state);
      if (locks.get(scene.id) !== key) {
        locks.set(scene.id, key);
        tour.updateNode({ id: scene.id, links: toLinks(scene, state) });
      }
    }
    const node = tour.getCurrentNode();
    if (node) syncMarkers(toMarkers(getScene(node.id), state));
    placed.update(state);
  });

  return {
    instance,
    dispose: () => {
      unsubscribe();
      placed.dispose();
      // A node change runs in async steps (load, fade, arrows) and checks
      // `state.loadingNode` between them, stopping quietly when it changed.
      // Destroyed mid-change (leaving the page or a Fast Refresh during a
      // transition), the last step would run on the destroyed plugin:
      // "Cannot read properties of undefined (reading 'clear')". Cancel the
      // change first. `state` is not in the plugin's public types.
      const tourState = (
        tour as unknown as { state?: { loadingNode: string | null } }
      ).state;
      if (tourState) tourState.loadingNode = null;
      instance.destroy();
    },
  };
}

export default function PanoramaViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const sceneId = useGameStore((s) => s.sceneId);
  const searchParams = useSearchParams();
  const dev = process.env.NODE_ENV === "development";
  const editMode = dev && searchParams.get("edit") === "1";
  // Dev only: /play?scene=<id>&yaw=…&pitch=… starts there (placing objects,
  // testing a room without walking to it). Read once, at creation.
  const [startAt] = useState(() => {
    const id = dev ? searchParams.get("scene") : null;
    if (!id || !SCENES.some((scene) => scene.id === id)) return null;
    const yaw = Number(searchParams.get("yaw") ?? Number.NaN);
    const pitch = Number(searchParams.get("pitch") ?? 0);
    return {
      id,
      view: Number.isFinite(yaw) ? { yaw, pitch: pitch || 0 } : undefined,
    };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Created on the next task, not synchronously. VirtualTourPlugin starts
    // loading the first node in a promise chain at init; destroying the viewer
    // before that chain resumes (React Strict Mode mounts, unmounts and
    // remounts synchronously in dev) deletes its datasource and throws
    // "Cannot read properties of undefined (reading 'loadNode')".
    let created: ReturnType<typeof createViewer> | null = null;
    const timer = window.setTimeout(() => {
      if (startAt) useGameStore.getState().setScene(startAt.id);
      created = createViewer(container, startAt?.view);
      setViewer(created.instance);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (created) {
        setViewer(null);
        created.dispose();
      }
    };
  }, [startAt]);

  return (
    <>
      <div ref={containerRef} className="absolute inset-0 isolate" />
      {editMode && viewer && <EditModeOverlay key={sceneId} viewer={viewer} />}
    </>
  );
}
