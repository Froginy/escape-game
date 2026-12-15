"use client";

import { useEffect } from "react";
import { useGameStore } from "@/game/store";
import { CloseButton } from "../ui/CloseButton";
import RobotGame from "./RobotGame";

/** Stays mounted while closed, so the player finds their progress again. */
export function RobotWindow() {
  const open = useGameStore((s) => s.minigame === "robot");
  const closeMinigame = useGameStore((s) => s.closeMinigame);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMinigame();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeMinigame]);

  return (
    <div
      hidden={!open}
      className="fixed inset-0 z-40 bg-night/80 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="robot-title"
    >
      <div className="panel mx-auto flex h-full max-w-[1240px] flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between py-1.5 pr-1.5 pl-6">
          <h2 id="robot-title" className="font-display text-2xl font-semibold">
            Mission Robot
          </h2>
          <CloseButton onClick={closeMinigame} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <RobotGame />
        </div>
      </div>
    </div>
  );
}
