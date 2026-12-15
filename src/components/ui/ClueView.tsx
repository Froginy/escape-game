"use client";

import { useEffect, useState } from "react";
import { revealClue } from "@/app/actions/reveal-clue";
import { photoUrl } from "@/game/assets";
import { CLUES } from "@/game/clues";
import { useGameStore } from "@/game/store";
import type { ClueId } from "@/game/types";
import { CloseButton } from "./CloseButton";
import { NotedLine } from "./Notebook";

/** Clues found just by looking at them: the digit is asked on opening. */
const SEEN: readonly ClueId[] = ["batteries"];

/**
 * Close-up of a clue (photo taken on the spot), slowly zooming in, with what
 * the notebook says about it. Opening a "seen" clue writes it down.
 */
export function ClueView() {
  const clueId = useGameStore((s) => s.clue);
  if (!clueId) return null;
  return <ClueViewContent key={clueId} clueId={clueId} />;
}

function ClueViewContent({ clueId }: { clueId: ClueId }) {
  const clue = CLUES[clueId];
  const close = useGameStore((s) => s.closeClue);
  const known = useGameStore((s) => s.clues[clueId]);
  const [digit, setDigit] = useState<string | null | undefined>(known);

  useEffect(() => {
    if (known || !SEEN.includes(clueId)) return;
    let cancelled = false;
    revealClue({ clueId })
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          useGameStore.getState().addClue(clueId, result.digit);
          setDigit(result.digit);
        } else {
          setDigit(null);
        }
      })
      .catch(() => {
        if (!cancelled) setDigit(null);
      });
    return () => {
      cancelled = true;
    };
  }, [clueId, known]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={clue.title}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-black/85 p-4 backdrop-blur-sm"
    >
      {clue.photo && (
        <div className="relative max-w-[min(1100px,100%)] overflow-hidden rounded-xl border-2 border-gold/60 shadow-[0_20px_60px_rgb(0_0_0/0.6)]">
          {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
          <img
            src={photoUrl(clue.photo)}
            alt={clue.title}
            className="block max-h-[68vh] max-w-full animate-[clue-zoom_9s_ease-out_both]"
          />
        </div>
      )}
      <div className="panel flex w-full max-w-[780px] flex-col gap-2 px-7 py-5">
        <p className="text-[12px] tracking-[0.15em] text-sage uppercase">
          {clue.place}
        </p>
        <p className="font-display text-2xl font-semibold">{clue.title}</p>
        <p className="text-[17px] leading-snug">{clue.note}</p>
        <NotedLine digit={digit} />
      </div>
      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
