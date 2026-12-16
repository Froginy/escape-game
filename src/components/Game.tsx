"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { startRun } from "@/app/actions/run";
import { useGameStore } from "@/game/store";
import { CameraView } from "./devices/CameraView";
import { PhoneView } from "./devices/PhoneView";
import { ScannerView } from "./devices/ScannerView";
import { TimetableView } from "./devices/TimetableView";
import { ClueView } from "./ui/ClueView";
import { CodeModal } from "./ui/CodeModal";
import { DocumentView } from "./ui/DocumentView";
import { HintPanel } from "./ui/HintPanel";
import { Hud } from "./ui/Hud";
import { IntroVideo } from "./ui/IntroVideo";
import { ItemView } from "./ui/ItemView";
import { Notebook } from "./ui/Notebook";
import { NotebookGuide } from "./ui/NotebookGuide";
import { OrderDialogue } from "./ui/OrderDialogue";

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

// A small item flying to the inventory (3D): loaded on the first pickup.
const ItemFlight = dynamic(() => import("./flight/ItemFlight"), {
  ssr: false,
});

// The coffee machine of the hall (3D): loaded when first opened.
const CoffeeMachine = dynamic(() => import("./devices/coffee/CoffeeMachine"), {
  ssr: false,
});

/** Starts or resumes the run; `onNone` when no run is open yet. */
function run(input: { create: boolean }, onNone?: () => void) {
  startRun(input)
    .then((result) => {
      if (!result.ok) {
        window.location.assign("/connexion"); // session expired
      } else if (!result.running) {
        onNone?.();
      } else {
        useGameStore.getState().startClock(result.elapsedMs);
        useGameStore.getState().setHints(result.hints);
      }
    })
    .catch(() =>
      useGameStore
        .getState()
        .showMessage(
          "Le serveur ne répond pas : le chrono n'a pas démarré. Rechargez la page.",
        ),
    );
}

export default function Game() {
  const inspecting = useGameStore((s) => s.inspecting);
  const device = useGameStore((s) => s.device);
  const flying = useGameStore((s) => s.flight !== null);
  const laptopOpen = useGameStore((s) => s.minigame === "robot");
  // Once opened, the laptop stays mounted (on, with the game's progress).
  const [laptopMounted, setLaptopMounted] = useState(false);
  if (laptopOpen && !laptopMounted) setLaptopMounted(true);

  // The run's clock is the server's: resume it after a reload; a new run
  // starts with the intro, and its clock once the intro is over.
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    run({ create: false }, () => setIntro(true));
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <PanoramaViewer />
      <Hud />
      {inspecting && <InspectView objectId={inspecting} />}
      <CodeModal />
      <ClueView />
      <DocumentView />
      <ItemView />
      <Notebook />
      <NotebookGuide />
      <HintPanel />
      <OrderDialogue />
      {device === "appareil-photo" && <CameraView />}
      {device === "scanner" && <ScannerView />}
      {device === "telephone" && <PhoneView />}
      {device === "emploi-du-temps" && <TimetableView />}
      {device === "machine-cafe" && <CoffeeMachine />}
      {laptopMounted && <MacWindow open={laptopOpen} />}
      {flying && <ItemFlight />}
      {intro && (
        <IntroVideo
          onDone={() => {
            setIntro(false);
            run({ create: true });
          }}
        />
      )}
    </main>
  );
}
