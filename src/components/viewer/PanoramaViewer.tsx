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
import { resolvePanorama, useGameStore, visibleMarkers } from "@/game/store";
import type { SceneConfig } from "@/game/types";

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
  return visibleMarkers(scene, state).map((marker) => {
    return {
      id: marker.id,
      position: { yaw: deg(marker.yaw), pitch: deg(marker.pitch) },
      html: '<img src="/ui/hotspot.svg" alt="" />',
      className: `hotspot hotspot--${marker.icon ?? "info"}`,
      size: { width: 72, height: 72 },
      anchor: "center center",
      tooltip: marker.label,
    };
  });
}

/**
 * Creates the viewer and wires it to the store. Returns a disposer.
 */
function createViewer(container: HTMLElement): {
  instance: Viewer;
  dispose: () => void;
} {
  const quality = getPanoQuality();
  const initial = useGameStore.getState();
  const startScene = getScene(initial.sceneId);
  // Panorama currently assigned to each node, to detect variant changes.
  const assigned = new Map(
    SCENES.map((scene) => [scene.id, resolvePanorama(scene, initial)]),
  );

  const instance = new Viewer({
    container,
    loadingTxt: "Chargement…",
    // The empty caption pushes fullscreen to the right, around the inventory.
    navbar: ["zoom", "caption", "fullscreen"],
    defaultYaw: deg(startScene.defaultView?.yaw),
    defaultPitch: deg(startScene.defaultView?.pitch),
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
        transitionOptions: {
          showLoader: true,
          speed: "20rpm",
          effect: "fade",
          rotation: true,
        },
      }),
    ],
  });

  const markers = instance.getPlugin<MarkersPlugin>(MarkersPlugin);
  const tour = instance.getPlugin<VirtualTourPlugin>(VirtualTourPlugin);

  tour.addEventListener("node-changed", ({ node }) => {
    const state = useGameStore.getState();
    if (state.sceneId !== node.id) state.setScene(node.id);
    markers.setMarkers(toMarkers(getScene(node.id), state));
  });

  markers.addEventListener("select-marker", ({ marker }) => {
    const node = tour.getCurrentNode();
    if (!node) return;
    const config = getScene(node.id).markers.find((m) => m.id === marker.id);
    if (config) runMarkerAction(config.action);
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
  });

  return {
    instance,
    dispose: () => {
      unsubscribe();
      instance.destroy();
    },
  };
}

export default function PanoramaViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const sceneId = useGameStore((s) => s.sceneId);
  const searchParams = useSearchParams();
  const editMode =
    process.env.NODE_ENV === "development" && searchParams.get("edit") === "1";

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
      created = createViewer(container);
      setViewer(created.instance);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (created) {
        setViewer(null);
        created.dispose();
      }
    };
  }, []);

  return (
    <>
      <div ref={containerRef} className="absolute inset-0" />
      {editMode && viewer && <EditModeOverlay key={sceneId} viewer={viewer} />}
    </>
  );
}
