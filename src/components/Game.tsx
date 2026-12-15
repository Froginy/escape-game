"use client";

import dynamic from "next/dynamic";
import { useGameStore } from "@/game/store";
import { RobotWindow } from "./robot/RobotWindow";
import { CodeModal } from "./ui/CodeModal";
import { Hud } from "./ui/Hud";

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

export default function Game() {
  const inspecting = useGameStore((s) => s.inspecting);

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <PanoramaViewer />
      <Hud />
      {inspecting && <InspectView objectId={inspecting} />}
      <CodeModal />
      <RobotWindow />
    </main>
  );
}
