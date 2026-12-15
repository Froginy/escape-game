"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useGameStore } from "@/game/store";
import { CameraView } from "./devices/CameraView";
import { ScannerView } from "./devices/ScannerView";
import { ClueView } from "./ui/ClueView";
import { CodeModal } from "./ui/CodeModal";
import { Hud } from "./ui/Hud";
import { Notebook } from "./ui/Notebook";

// Photo Sphere Viewer reads `window` when imported: browser only.
const PanoramaViewer = dynamic(() => import("./viewer/PanoramaViewer"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center text-gold">
      Chargement…
    </div>
  ),
});

// three.js + R3F: loaded only when the player opens an inspection.
const InspectView = dynamic(() => import("./inspect/InspectView"), {
  ssr: false,
});

// The laptop of room 102 (3D + its desktop): loaded when first opened.
const MacWindow = dynamic(() => import("./mac/MacWindow"), { ssr: false });

export default function Game() {
  const inspecting = useGameStore((s) => s.inspecting);
  const device = useGameStore((s) => s.device);
  const laptopOpen = useGameStore((s) => s.minigame === "robot");
  // Once opened, the laptop stays mounted (on, with the game's progress).
  const [laptopMounted, setLaptopMounted] = useState(false);
  if (laptopOpen && !laptopMounted) setLaptopMounted(true);

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <PanoramaViewer />
      <Hud />
      {inspecting && <InspectView objectId={inspecting} />}
      <CodeModal />
      <ClueView />
      <Notebook />
      {device === "appareil-photo" && <CameraView />}
      {device === "scanner" && <ScannerView />}
      {laptopMounted && <MacWindow open={laptopOpen} />}
    </main>
  );
}
