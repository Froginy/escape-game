"use client";

import { useEffect } from "react";
import { photoUrl } from "@/game/assets";
import { CLUES, CODE_LENGTH } from "@/game/clues";
import { useGameStore } from "@/game/store";
import { CLUE_IDS } from "@/game/types";
import { BlocBotIcon } from "../mac/icons";
import { CloseButton } from "./CloseButton";

const INK = "#24324a";
const RED_INK = "#b4362b";

/** Ruled paper of the pages. */
const PAPER = {
  backgroundColor: "#f4ecd8",
  backgroundImage:
    "repeating-linear-gradient(to bottom, transparent 0 31px, rgb(72 104 150 / 0.22) 31px 32px)",
  backgroundPosition: "0 18px",
};

/**
 * The player's road book, opened with the hint button once picked up in the
 * amphitheatre: the digits found so far and where each came from. Clues are
 * written in it automatically when found.
 */
export function Notebook() {
  const open = useGameStore((s) => s.notebookOpen);
  const close = useGameStore((s) => s.closeNotebook);
  const clues = useGameStore((s) => s.clues);
  const openClue = useGameStore((s) => s.openClue);
  const timetable = useGameStore((s) => s.timetable);
  const openDevice = useGameStore((s) => s.openDevice);
  const openGuide = useGameStore((s) => s.openGuide);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // The guide, opened from here, closes first.
      if (e.key === "Escape" && !useGameStore.getState().guideOpen) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;
  const found = CLUE_IDS.filter((id) => clues[id]);
  const digits = found.map((id) => clues[id]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Carnet de route"
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-night/70 p-4 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="relative grid w-full max-w-[980px] animate-[notebook-open_0.35s_ease-out] rounded-[18px] bg-[#1d3a2c] p-3 shadow-[0_30px_80px_rgb(0_0_0/0.55)] sm:grid-cols-2 sm:p-4"
        style={{ color: INK }}
      >
        {/* Elastic band */}
        <span className="absolute top-0 right-10 bottom-0 hidden w-3 bg-[#7a1f1a] shadow-[inset_0_0_3px_rgb(0_0_0/0.5)] sm:block" />

        <section
          className="flex min-h-[420px] flex-col gap-6 rounded-l-[10px] rounded-r-[10px] px-8 py-8 sm:rounded-r-none sm:shadow-[inset_-18px_0_24px_-18px_rgb(0_0_0/0.35)]"
          style={PAPER}
        >
          <header>
            <h2 className="font-display text-4xl font-semibold italic">
              Carnet de route
            </h2>
            <p className="mt-1 text-[15px] opacity-75">
              Six chiffres ouvrent le coffre. Chaque indice en donne un.
            </p>
            <button
              type="button"
              onClick={openGuide}
              className="mt-1 cursor-pointer text-[14px] underline decoration-dotted underline-offset-4 opacity-70 hover:opacity-100"
            >
              Comment ça marche ?
            </button>
          </header>

          <div>
            <p className="font-display text-lg font-semibold">
              Chiffres trouvés · {digits.length}/{CODE_LENGTH}
            </p>
            <ul className="mt-3 flex gap-2.5">
              {Array.from({ length: CODE_LENGTH }, (_, i) => (
                <li
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed boxes
                  key={i}
                  className="flex size-12 items-center justify-center rounded-md border-2 font-display text-3xl font-bold lining-nums"
                  style={{
                    borderColor: digits[i] ? RED_INK : "rgb(36 50 74 / 0.3)",
                    color: digits[i] ? RED_INK : "rgb(36 50 74 / 0.35)",
                    background: "rgb(255 255 255 / 0.35)",
                  }}
                >
                  {digits[i] ?? "?"}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[14px] italic opacity-70">
              Dans l'ordre où je les ai trouvés. Le bon ordre, lui, reste à
              découvrir.
            </p>
          </div>

          {timetable && (
            <button
              type="button"
              onClick={() => openDevice("emploi-du-temps")}
              className="self-start cursor-pointer border-b-2 border-dashed border-current/40 font-display text-lg font-semibold hover:border-current"
              style={{ color: RED_INK }}
            >
              ✎ Recopié : l'emploi du temps des casiers
            </button>
          )}
        </section>

        <section
          className="mt-3 flex min-h-[420px] flex-col gap-4 rounded-[10px] py-8 pr-14 pl-8 sm:mt-0 sm:rounded-l-none sm:shadow-[inset_18px_0_24px_-18px_rgb(0_0_0/0.35)]"
          style={PAPER}
        >
          <h3 className="font-display text-2xl font-semibold italic">
            Indices
          </h3>
          {found.length === 0 ? (
            <p className="text-[15px] italic opacity-70">
              Rien pour l'instant. Chaque indice trouvé s'inscrira ici.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {found.map((id) => {
                const clue = CLUES[id];
                return (
                  <li key={id} className="flex items-start gap-4">
                    {clue.photo ? (
                      <button
                        type="button"
                        onClick={() => openClue(id)}
                        title="Revoir"
                        className="size-16 shrink-0 cursor-pointer overflow-hidden rounded-sm border-4 border-white bg-white shadow-md transition-transform hover:-rotate-2"
                      >
                        {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
                        <img
                          src={photoUrl(clue.photo)}
                          alt=""
                          className="size-full object-cover"
                        />
                      </button>
                    ) : clue.icon === "blocbot" ? (
                      <span className="flex size-16 shrink-0 items-center justify-center rounded-sm border-4 border-white bg-white shadow-md">
                        <BlocBotIcon size={48} />
                      </span>
                    ) : (
                      <span className="flex size-16 shrink-0 items-center justify-center rounded-sm border-2 border-dashed border-current/30 font-display text-2xl opacity-60">
                        ✎
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-xl font-semibold leading-tight">
                        {clue.title}
                      </p>
                      <p className="text-[12px] tracking-[0.12em] uppercase opacity-60">
                        {clue.place}
                      </p>
                      <p className="mt-1 text-[14px] leading-snug">
                        {clue.note}
                      </p>
                    </div>
                    <span
                      className="flex size-11 shrink-0 -rotate-6 items-center justify-center rounded-full border-2 font-display text-2xl font-bold lining-nums"
                      style={{ borderColor: RED_INK, color: RED_INK }}
                    >
                      {clues[id]}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <CloseButton onClick={close} className="absolute -top-3 -right-3" />
      </div>
    </div>
  );
}

/** Line shown under a clue once noted, or where the notebook is. */
export function NotedLine({ digit }: { digit: string | null | undefined }) {
  const hasNotebook = useGameStore((s) => s.inventory.includes("carnet"));
  if (digit === undefined) return null;
  if (digit === null) {
    return (
      <p className="text-[15px] text-sage">
        Impossible de noter cet indice pour l'instant.
      </p>
    );
  }
  return (
    <p className="font-display text-lg font-semibold text-gold lining-nums">
      {hasNotebook
        ? `✎ Noté dans le carnet : ${digit}`
        : `Chiffre à retenir : ${digit}. Un carnet aiderait à ne rien oublier…`}
    </p>
  );
}
