"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { SCENES } from "@/game/scenes";
import { useGameStore } from "@/game/store";
import { CLUE_IDS } from "@/game/types";

/** Scenes where the safe stands: having been there = having found it. */
const SAFE_SCENES = new Set(
  SCENES.filter((s) => s.placedObjects?.some((o) => o.model === "coffre")).map(
    (s) => s.id,
  ),
);

/** Delay after the last window closes (or the arrival), before speaking. */
const DELAY_MS = 900;

/**
 * The player's thoughts once the notebook is full, if the safe has been
 * found: the digits are not enough, their order is still to find. Said once,
 * when no other window is open, with a hint on where to look.
 */
export function OrderDialogue() {
  const sceneId = useGameStore((s) => s.sceneId);
  const complete = useGameStore((s) => CLUE_IDS.every((id) => s.clues[id]));
  const opened = useGameStore((s) => s.flags.includes("coffre-ouvert"));
  const timetableRead = useGameStore((s) => s.timetable !== null);
  const busy = useGameStore(
    (s) =>
      s.clue !== null ||
      s.device !== null ||
      s.puzzle !== null ||
      s.minigame !== null ||
      s.viewedItem !== null ||
      s.inspecting !== null ||
      s.guideOpen ||
      s.hintOpen ||
      s.notebookOpen,
  );
  const [safeSeen, setSafeSeen] = useState(false);
  const [state, setState] = useState<"waiting" | "open" | "done">("waiting");
  const [line, setLine] = useState(0);

  if (!safeSeen && SAFE_SCENES.has(sceneId)) setSafeSeen(true);
  const ready = state === "waiting" && safeSeen && complete && !opened && !busy;

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setState("open"), DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  const lines = [
    "Six chiffres. Le carnet est complet !",
    "Mais tapés dans l'ordre où je les ai trouvés, ils n'ouvriront sûrement pas le coffre du bureau. Il faut trouver le bon ordre.",
    timetableRead
      ? "Cet emploi du temps recopié dans le carnet… Chaque indice y a peut-être sa place."
      : "Tous ces indices viennent de cours différents… Quelque part, quelqu'un doit bien avoir le programme de la journée.",
  ];
  const last = line === lines.length - 1;
  const next = () => (last ? setState("done") : setLine(line + 1));

  if (state !== "open") return null;

  return (
    // The whole screen catches clicks: one click, next line.
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Le carnet est complet"
      className="fixed inset-0 z-40 flex cursor-pointer outline-none items-end justify-center bg-[linear-gradient(transparent_45%,rgb(12_33_26/0.75))] px-4 pb-40"
      // Focused when shown, and kept by clicks: it takes the keyboard.
      ref={(node) => node?.focus()}
      tabIndex={-1}
      onClick={next}
      onKeyDown={(e) => {
        if (e.key === "Escape") setState("done");
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault(); // no click of the button on top of it
          next();
        }
      }}
    >
      <div className="panel flex w-full max-w-[720px] animate-rise-in items-start gap-5 px-6 py-5">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gold/15">
          <Image src="/ui/notebook.svg" alt="" width={30} height={30} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p
            key={line}
            className="animate-rise-in font-display text-[22px] leading-snug"
          >
            {lines[line]}
          </p>
          <div className="flex items-center justify-between">
            <span className="flex gap-1.5" aria-hidden>
              {lines.map((text, i) => (
                <span
                  key={text}
                  className={`size-1.5 rounded-full ${i === line ? "bg-gold" : "bg-sage/40"}`}
                />
              ))}
            </span>
            <button
              type="button"
              className="cursor-pointer rounded-xl bg-gold px-5 py-2 font-display text-lg font-bold text-night hover:bg-cream"
            >
              {last ? "Au travail" : "Suite →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
