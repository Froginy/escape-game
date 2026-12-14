"use client";

import { useEffect } from "react";
import { getScene } from "@/game/scenes";
import { useGameStore } from "@/game/store";
import { Inventory } from "./Inventory";

const MESSAGE_DURATION_MS = 3500;

export function Hud() {
  const sceneId = useGameStore((s) => s.sceneId);
  const message = useGameStore((s) => s.message);
  const dismissMessage = useGameStore((s) => s.dismissMessage);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(dismissMessage, MESSAGE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, dismissMessage]);

  return (
    <>
      <div className="pointer-events-none fixed left-4 top-4 z-10 rounded-full bg-black/50 px-4 py-1.5 text-sm text-white/90 backdrop-blur">
        {getScene(sceneId).name}
      </div>
      <Inventory />
      {message && (
        <output className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex justify-center px-4">
          <p className="rounded-lg bg-black/80 px-5 py-3 text-center text-white shadow-lg">
            {message}
          </p>
        </output>
      )}
    </>
  );
}
