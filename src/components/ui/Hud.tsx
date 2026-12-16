"use client";

import { useEffect, useState } from "react";
import { MAX_HINTS } from "@/game/hints";
import { getScene } from "@/game/scenes";
import { useGameStore } from "@/game/store";
import { formatDuration } from "@/game/time";
import { Inventory } from "./Inventory";
import { Timer } from "./Timer";

const MESSAGE_DURATION_MS = 3500;

/** The run's clock, started by the server (startRun) and stopped at the exit. */
function ElapsedTimer() {
  const startedAt = useGameStore((s) => s.runStartedAt);
  const finalMs = useGameStore((s) => s.runDurationMs);
  // Read the clock in the effect only: never during the prerender.
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (startedAt === null || finalMs !== null) return;
    const tick = () => setElapsed(Date.now() - startedAt);
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [startedAt, finalMs]);

  const ms = finalMs ?? elapsed;
  return <Timer time={formatDuration(ms)} />;
}

export function Hud() {
  const sceneId = useGameStore((s) => s.sceneId);
  const message = useGameStore((s) => s.message);
  const dismissMessage = useGameStore((s) => s.dismissMessage);
  const openHint = useGameStore((s) => s.openHint);
  const hintsLeft = useGameStore((s) => MAX_HINTS - s.hints.length);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(dismissMessage, MESSAGE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, dismissMessage]);

  return (
    <>
      <p className="panel-glass pointer-events-none fixed left-4 top-[92px] z-10 px-4 py-1.5 font-display text-lg font-semibold sm:left-12 sm:top-10 sm:px-6 sm:py-3.5 sm:text-2xl">
        {getScene(sceneId).name}
      </p>
      <div className="pointer-events-none fixed inset-x-0 top-4 z-10 flex justify-center sm:top-10">
        <ElapsedTimer />
      </div>
      {/* Hints: MAX_HINTS per run (HintPanel). */}
      <button
        type="button"
        onClick={openHint}
        aria-label={`Indice (${hintsLeft} restant${hintsLeft > 1 ? "s" : ""})`}
        className="fixed right-4 top-4 z-10 flex cursor-pointer items-center gap-3.5 rounded-[20px] bg-gold p-3.5 font-display font-bold text-night hover:bg-cream sm:right-12 sm:top-10 sm:px-6"
      >
        <span className="flex size-9 items-center justify-center rounded-full border-2 border-night text-xl">
          ?
        </span>
        <span className="hidden text-[22px] tracking-[0.1em] sm:inline">
          INDICE
        </span>
        {/* Hints left */}
        <span
          aria-hidden="true"
          className={`absolute -right-2 -bottom-2 flex size-7 items-center justify-center rounded-full border-2 border-gold font-sans text-[14px] ${
            hintsLeft > 0 ? "bg-night text-gold" : "bg-night/80 text-sage"
          }`}
        >
          {hintsLeft}
        </span>
      </button>
      <Inventory />
      {message && (
        <div className="pointer-events-none fixed inset-x-0 bottom-44 z-30 flex justify-center px-4">
          <div className="panel pointer-events-auto flex w-full max-w-[780px] flex-col gap-4 px-8 py-7">
            <output className="text-xl leading-[1.4] sm:text-[26px]">
              {message}
            </output>
            <button
              type="button"
              onClick={dismissMessage}
              className="cursor-pointer self-end font-display text-sm font-semibold tracking-[0.15em] text-sage hover:text-cream"
            >
              CONTINUER ▸
            </button>
          </div>
        </div>
      )}
    </>
  );
}
