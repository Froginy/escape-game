"use client";

import { useCallback, useEffect, useState } from "react";
import { revealClue } from "@/app/actions/reveal-clue";
import { photoUrl } from "@/game/assets";
import { CLUES } from "@/game/clues";
import { useGameStore } from "@/game/store";
import type { ClueId } from "@/game/types";
import { CloseButton } from "./CloseButton";
import { NotedLine } from "./Notebook";

/**
 * Clues found just by looking at them: the digit is asked on opening, or on
 * a click on it when the clue has a `spot` (the player must notice it).
 */
const SEEN: readonly ClueId[] = ["batteries", "affiche", "trioux"];

/**
 * Close-up of a clue (photo taken on the spot), slowly zooming in, with what
 * the notebook says about it. Opening a "seen" clue writes it down, or
 * clicking its digit when it has a `spot`.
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
  const [asking, setAsking] = useState(false);
  const spot = SEEN.includes(clueId) ? clue.spot : undefined;

  /** Asks the server for the digit and writes it down. */
  const reveal = useCallback(
    (isCancelled: () => boolean = () => false) => {
      setAsking(true);
      revealClue({ clueId })
        .then((result) => {
          if (isCancelled()) return;
          if (result.ok) {
            useGameStore.getState().addClue(clueId, result.digit);
            setDigit(result.digit);
          } else {
            setDigit(null);
          }
        })
        .catch(() => {
          if (!isCancelled()) setDigit(null);
        })
        .finally(() => {
          if (!isCancelled()) setAsking(false);
        });
    },
    [clueId],
  );

  // Without a spot, opening the clue is enough.
  useEffect(() => {
    if (known || spot || !SEEN.includes(clueId)) return;
    let cancelled = false;
    reveal(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [clueId, known, spot, reveal]);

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
          {/* The spot zooms with the photo: both in the animated box. */}
          <div className="relative animate-[clue-zoom_9s_ease-out_both]">
            {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
            <img
              src={photoUrl(clue.photo)}
              alt={clue.title}
              className="block max-h-[68vh] max-w-full"
            />
            {spot && (
              <button
                type="button"
                aria-label="Noter ce chiffre"
                disabled={digit !== undefined || asking}
                onClick={() => reveal()}
                className={`absolute rounded-full ${
                  digit
                    ? "animate-pop-in border-4 border-gold shadow-[0_0_24px_rgb(212_175_95/0.8)]"
                    : "cursor-pointer"
                }`}
                style={{
                  left: `${spot.x * 100}%`,
                  top: `${spot.y * 100}%`,
                  width: `${spot.w * 100}%`,
                  height: `${spot.h * 100}%`,
                }}
              />
            )}
          </div>
        </div>
      )}
      <div className="panel flex w-full max-w-[780px] flex-col gap-2 px-7 py-5">
        <p className="text-[12px] tracking-[0.15em] text-sage uppercase">
          {clue.place}
        </p>
        <p className="font-display text-2xl font-semibold">{clue.title}</p>
        <p className="text-[17px] leading-snug">{clue.note}</p>
        {spot && digit === undefined ? (
          <p className="text-[15px] text-sage">
            Un détail mérite d'être retenu : cliquez dessus pour le noter.
          </p>
        ) : (
          <NotedLine digit={digit} />
        )}
      </div>
      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
