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
import { getScene, SCENES } from "@/game/scenes";
import { type ScreenOrigin, setScreenOrigin } from "@/game/screen-origin";
import { resolvePanorama, useGameStore, visibleMarkers } from "@/game/store";
import type { SceneConfig } from "@/game/types";
import { createPlacedObjects } from "./pano-objects";

const EditModeOverlay = dynamic(() => import("./EditModeOverlay"), {
  ssr: false,
});

const deg = (d = 0) => (d * Math.PI) / 180;

function createArrow(): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = '<img src="/ui/arrow.svg" alt="Se déplacer" />';
  return button;
}

type Snapshot = ReturnType<typeof useGameStore.getState>;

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
    links: scene.links.map((link) => ({
      nodeId: link.to,
      position: { yaw: deg(link.yaw), pitch: deg(link.pitch) },
    })),
  };
}

function toMarkers(scene: SceneConfig, state: Snapshot): MarkerConfig[] {
  return visibleMarkers(scene, state).flatMap((marker) => {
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
    if (!marker.screen) return hotspot;
    const [a, b, c, d] = marker.screen.corners.map(({ yaw, pitch }) => ({
      yaw: deg(yaw),
      pitch: deg(pitch),
    }));
    const screen: MarkerConfig = {
      id: `${marker.id}-screen`,
      imageLayer: marker.screen.image,
      position: [a, b, c, d],
      tooltip: marker.label,
      data: marker.id,
    };
    return [screen, hotspot];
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
          speed: 700, // ms
          effect: "fade",
          rotation: false,
          ...arrivalView(toNode.id, fromNode?.id),
        }),
      }),
    ],
  });

  const markers = instance.getPlugin<MarkersPlugin>(MarkersPlugin);
  const tour = instance.getPlugin<VirtualTourPlugin>(VirtualTourPlugin);
  const placed = createPlacedObjects(instance, (config) =>
    runMarkerAction(config.action),
  );

  // 3D objects belong to one panorama: drop them as soon as another one starts
  // loading, and add those of the new node once it is displayed.
  instance.addEventListener("panorama-load", () => placed.clear());

  tour.addEventListener("node-changed", ({ node }) => {
    const state = useGameStore.getState();
    if (state.sceneId !== node.id) state.setScene(node.id);
    const scene = getScene(node.id);
    markers.setMarkers(toMarkers(scene, state));
    placed.show(scene, state, panoUrl(resolvePanorama(scene, state), quality));
  });

  markers.addEventListener("select-marker", ({ marker }) => {
    const node = tour.getCurrentNode();
    if (!node) return;
    const config = getScene(node.id).markers.find((m) => m.id === marker.data);
    if (!config) return;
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
    const node = tour.getCurrentNode();
    if (node) markers.setMarkers(toMarkers(getScene(node.id), state));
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
