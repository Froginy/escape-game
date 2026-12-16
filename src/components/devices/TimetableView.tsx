"use client";

import { useEffect, useState } from "react";
import { timetable } from "@/app/actions/timetable";
import { CODE_LENGTH } from "@/game/clues";
import { useGameStore } from "@/game/store";
import { CLUE_IDS, type ClueId } from "@/game/types";
import { CloseButton } from "../ui/CloseButton";

/** The lesson each clue matches: the player links them by subject and room. */
const LESSONS: Record<ClueId, { subject: string; room: string }> = {
  batteries: {
    subject: "Audiovisuel : Réservation matériel",
    room: "Salle réservation",
  },
  robot: { subject: "Algorithmique & Code Scratch", room: "Salle 102" },
  trioux: {
    subject: "Communication & Recherche de stage",
    room: "Salle 02F - M. Trioux",
  },
  interro: {
    subject: "Évaluation Développement Web",
    room: "Salle 03F - M. Avril",
  },
  ouverture: { subject: "Photographie & Prise de vue", room: "Studio" },
  affiche: { subject: "Communication Événementielle", room: "Affiches - BDE" },
};

/**
 * Monday, hour by hour. `lesson` = index of the lesson in the order given by
 * the server; its color belongs to the time slot, not to the lesson, so the
 * code says nothing about the order.
 */
const ROWS: { hours: string[]; lesson?: number; color?: string }[] = [
  { hours: ["08:00-09:00", "09:00-10:00"], lesson: 0, color: "#dfe7f1" },
  { hours: ["10:00-11:00"], lesson: 1, color: "#fde3a4" },
  { hours: ["11:00-12:00"], lesson: 2, color: "#d3f3dc" },
  { hours: ["12:00-13:00"] },
  { hours: ["13:00-14:00"] },
  { hours: ["14:00-15:00"], lesson: 3, color: "#e7e7e9" },
  { hours: ["15:00-16:00"], lesson: 4, color: "#e5dcf9" },
  { hours: ["16:00-17:00"], lesson: 5, color: "#fdd9c4" },
  { hours: ["17:00-18:00"] },
];

/**
 * What the player makes of the timetable: vague at first, clearer with each
 * clue found (never says outright that it gives the order of the code).
 */
function thought(found: number): string {
  if (found <= 2) {
    return "L'emploi du temps du lundi… À quoi ça peut bien correspondre ?";
  }
  if (found <= 4) {
    return "Tiens, certains cours me disent quelque chose… J'ai déjà vu certaines de ces salles.";
  }
  if (found < CODE_LENGTH) {
    return "Presque chaque cours rappelle un de mes indices : la matière, la salle…";
  }
  return "Six cours, six indices… Et si la journée se lisait dans l'ordre du code ?";
}

/**
 * The timetable in the display case of the casiers: the six lessons that
 * match the clues give the order of the digits. That order comes from the
 * server (`timetable`, env CODE_ORDER), not from the code.
 */
export function TimetableView() {
  const close = useGameStore((s) => s.closeDevice);
  const known = useGameStore((s) => s.timetable);
  const found = useGameStore(
    (s) => CLUE_IDS.filter((id) => s.clues[id]).length,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (known) return;
    let alive = true;
    timetable()
      .then((result) => {
        if (!alive) return;
        if (result.ok) useGameStore.getState().setTimetable(result.order);
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [known]);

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
      aria-label="Emploi du temps"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/85 p-3 backdrop-blur-sm"
    >
      <div className="relative max-h-[82vh] w-full max-w-[860px] animate-[notebook-open_0.5s_ease-out_both] overflow-hidden overflow-y-auto rounded-md bg-[#dcdcdc] px-[7%] py-5 font-[system-ui,sans-serif] text-[#14213d] lining-nums shadow-[0_20px_60px_rgb(0_0_0/0.6)]">
        <Disc className="-top-6 -left-10 h-24 w-48 -rotate-12" />
        <Disc className="-top-8 right-[18%] h-16 w-36 rotate-6" />
        <Disc className="-bottom-8 -left-8 h-16 w-32" />
        <Disc className="right-[2%] -bottom-8 h-16 w-36 -rotate-6" />

        <div className="relative mb-4 flex flex-wrap items-end justify-between gap-2 pl-[18%]">
          <p className="text-[17px] tracking-wide">DÉPARTEMENT MMI</p>
          <p className="font-mono text-[24px] font-black tracking-[0.12em] [text-shadow:1px_1px_0_#14213d]">
            EMPLOI DU TEMPS
          </p>
        </div>

        {failed ? (
          <p className="relative py-16 text-center text-[16px] italic text-black/60">
            La feuille a été arrachée… Impossible de lire l'emploi du temps.
          </p>
        ) : !known ? (
          <p className="relative py-16 text-center text-[16px] text-black/50">
            …
          </p>
        ) : (
          <div className="relative grid grid-cols-[18%_1fr] gap-[3px] text-[13px] sm:text-[14px]">
            <span />
            <span className="bg-white py-2.5 text-center font-bold">LUNDI</span>
            {ROWS.map((row) => {
              const clue =
                row.lesson === undefined ? undefined : known[row.lesson];
              const lesson = clue ? LESSONS[clue] : undefined;
              return (
                <div key={row.hours[0]} className="contents">
                  <div className="flex flex-col gap-[3px]">
                    {row.hours.map((hours) => (
                      <span
                        key={hours}
                        className="flex h-[34px] items-center justify-center bg-white text-[12px] font-semibold sm:text-[13px]"
                      >
                        {hours}
                      </span>
                    ))}
                  </div>
                  <div
                    className="flex flex-col items-center justify-center text-center leading-snug"
                    style={{ background: lesson ? row.color : "#ffffff" }}
                  >
                    {lesson && (
                      <>
                        <span>{lesson.subject}</span>
                        <span className="text-[12px]">({lesson.room})</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="panel max-w-[640px] px-6 py-3 text-center text-[15px]">
        {thought(found)}
      </p>
      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}

/** Grey-blue disc of the background, as on the printed sheet. */
function Disc({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-[50%] bg-gradient-to-br from-[#e6e9ef] via-[#8d98ad] to-[#2f3d5c] shadow-[0_6px_0_#56627a] ${className}`}
    />
  );
}
