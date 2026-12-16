"use client";

import { useEffect, useState } from "react";
import { takeHint } from "@/app/actions/hint";
import { type HintId, hintText, MAX_HINTS, nextHint } from "@/game/hints";
import { useGameStore } from "@/game/store";
import { CloseButton } from "./CloseButton";

/** Hints left, as gold dots (spent ones hollow). */
function HintDots({ left }: { left: number }) {
  return (
    <span
      className="flex gap-1.5"
      role="img"
      aria-label={`${left} indice(s) restant(s)`}
    >
      {Array.from({ length: MAX_HINTS }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed dots
          key={i}
          className={`size-3 rounded-full border-2 border-gold ${i < left ? "bg-gold" : ""}`}
        />
      ))}
    </span>
  );
}

/**
 * The hint button's window: the hints already given (free to read again)
 * and, while some are left, one more chosen from the player's progress.
 */
export function HintPanel() {
  const open = useGameStore((s) => s.hintOpen);
  const close = useGameStore((s) => s.closeHint);
  const hints = useGameStore((s) => s.hints);
  const sceneId = useGameStore((s) => s.sceneId);
  const inventory = useGameStore((s) => s.inventory);
  const pickedUp = useGameStore((s) => s.pickedUp);
  const flags = useGameStore((s) => s.flags);
  const clues = useGameStore((s) => s.clues);
  const timetable = useGameStore((s) => s.timetable);
  const documentsRead = useGameStore((s) => s.documentsRead);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<HintId | null>(null);

  if (!open && (fresh || error)) {
    setFresh(null);
    setError(null);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;
  const left = MAX_HINTS - hints.length;
  const next = nextHint(
    { sceneId, inventory, pickedUp, flags, clues, timetable, documentsRead },
    hints,
  );

  const ask = () => {
    if (!next) return;
    setAsking(true);
    setError(null);
    takeHint(next)
      .then((result) => {
        if (result.ok) {
          useGameStore.getState().setHints(result.hints);
          setFresh(next);
        } else {
          setError(
            result.reason === "session"
              ? "Session expirée : reconnectez-vous pour demander un indice."
              : "Impossible d'obtenir un indice pour l'instant.",
          );
        }
      })
      .catch(() => setError("Le serveur ne répond pas. Réessayez."))
      .finally(() => setAsking(false));
  };

  const older = hints.filter((id) => id !== fresh).reverse();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Indices"
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-night/70 p-4 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="panel relative flex w-full max-w-[600px] animate-rise-in flex-col gap-5 px-8 py-7">
        <header className="flex items-center justify-between gap-4 pr-10">
          <h2 className="font-display text-3xl font-semibold">Coup de pouce</h2>
          <HintDots left={left} />
        </header>

        {fresh && (
          <p
            key={fresh}
            className="animate-rise-in rounded-xl border-2 border-gold bg-gold/10 px-5 py-4 font-display text-[21px] leading-snug"
          >
            {hintText(fresh)}
          </p>
        )}

        {!fresh &&
          (left === 0 ? (
            <p className="text-[17px] leading-snug">
              Vous avez utilisé vos {MAX_HINTS} indices. Le carnet reste votre
              meilleur allié.
            </p>
          ) : next ? (
            <div className="flex flex-col items-start gap-4">
              <p className="text-[17px] leading-snug">
                Bloqué ? Un indice vous souffle quoi faire ensuite.{" "}
                <span className="text-sage">
                  Il vous en reste {left} pour toute la partie.
                </span>
              </p>
              <button
                type="button"
                onClick={ask}
                disabled={asking}
                className="cursor-pointer rounded-xl bg-gold px-6 py-2.5 font-display text-lg font-bold text-night hover:bg-cream disabled:cursor-wait disabled:opacity-70"
              >
                {asking ? "…" : "Utiliser un indice"}
              </button>
            </div>
          ) : (
            <p className="text-[17px] leading-snug">
              Rien de plus à vous souffler pour l'instant : relisez les indices
              déjà reçus.
            </p>
          ))}

        {error && <p className="text-[15px] text-[#e7a59c]">{error}</p>}

        {older.length > 0 && (
          <section className="flex flex-col gap-2 border-t border-gold/25 pt-4">
            <p className="text-[12px] tracking-[0.15em] text-sage uppercase">
              Indices déjà reçus
            </p>
            <ul className="flex flex-col gap-2">
              {older.map((id) => (
                <li key={id} className="text-[16px] leading-snug opacity-85">
                  {hintText(id)}
                </li>
              ))}
            </ul>
          </section>
        )}

        <CloseButton onClick={close} className="absolute -top-3 -right-3" />
      </div>
    </div>
  );
}
