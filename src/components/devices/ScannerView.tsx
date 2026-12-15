"use client";

import { useEffect, useState } from "react";
import { revealClue } from "@/app/actions/reveal-clue";
import { photoUrl } from "@/game/assets";
import { useGameStore } from "@/game/store";
import { CloseButton } from "../ui/CloseButton";
import { NotedLine } from "../ui/Notebook";
import { playScan } from "./sounds";

const SCAN_S = 3.4;
const SHEET_RATIO = 1148 / 1662;

/**
 * The break room's scanner reads the test paper picked up in room 003: the
 * scan shows the teacher's mark, which is the clue's digit (from the server).
 */
export function ScannerView() {
  const close = useGameStore((s) => s.closeDevice);
  // Already scanned: show the result straight away.
  const [known] = useState(() => useGameStore.getState().clues.interro);
  const [scanning, setScanning] = useState(!known);
  const [digit, setDigit] = useState<string | null | undefined>(known);

  useEffect(() => {
    if (known) return;
    let cancelled = false;
    const stopSound = playScan(SCAN_S);
    const reveal = revealClue({ clueId: "interro" }).catch(
      () => ({ ok: false }) as const,
    );
    const timer = new Promise((resolve) =>
      setTimeout(resolve, SCAN_S * 1000 + 150),
    );
    Promise.all([reveal, timer]).then(([result]) => {
      if (cancelled) return;
      if (result.ok) {
        useGameStore.getState().addClue("interro", result.digit);
        setDigit(result.digit);
      } else {
        setDigit(null);
      }
      setScanning(false);
    });
    return () => {
      cancelled = true;
      stopSound();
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
      aria-label="Scanner"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-night/85 p-4 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-[560px] flex-col overflow-hidden rounded-xl bg-[#2a2d31] shadow-[0_24px_70px_rgb(0_0_0/0.6)]">
        <div className="flex items-center justify-between bg-[#3a3e44] px-4 py-2 font-sans text-[13px] text-white/80">
          <span>Numérisation · copie-interro.pdf</span>
          <span className="tabular-nums">
            {scanning ? "300 ppp…" : "Terminé"}
          </span>
        </div>
        <div className="p-5">
          <div
            className="relative mx-auto w-full max-w-[380px] overflow-hidden bg-white"
            style={{ aspectRatio: SHEET_RATIO, maxHeight: "62vh" }}
          >
            {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
            <img
              src={photoUrl("copie-interro")}
              alt="Copie d'interro numérisée"
              className="absolute inset-0 size-full object-cover"
              style={{
                filter: "grayscale(1) contrast(1.35) brightness(1.12)",
                animation: scanning
                  ? `scan-reveal ${SCAN_S}s linear both`
                  : undefined,
              }}
            />
            {scanning && (
              <div
                className="absolute inset-x-0 h-[3%] bg-[linear-gradient(to_bottom,transparent,rgb(150_255_190/0.9),transparent)] shadow-[0_0_24px_8px_rgb(120_255_170/0.55)]"
                style={{ animation: `scan-bar ${SCAN_S}s linear both` }}
              />
            )}
            {!scanning && digit && (
              <div
                className="absolute top-[3%] left-[6%] flex -rotate-[9deg] items-baseline gap-1 rounded-[50%] border-[3px] border-[#c8281e] px-4 py-1 font-display font-bold text-[#c8281e]"
                style={{ animation: "mark-in 0.5s ease-out both" }}
              >
                <span className="text-5xl leading-none lining-nums">
                  {digit}
                </span>
                <span className="text-2xl">/20</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel flex w-full max-w-[560px] min-h-[92px] flex-col justify-center gap-1 px-6 py-4">
        <p className="text-[17px]">
          {scanning
            ? "La copie glisse sous le capot, le scanner s'emballe…"
            : "La note apparaît en rouge en haut de la copie. Aïe. Liamovitch n'a visiblement pas révisé… Pas brillant, le pauvre, mais au moins ça fait un chiffre."}
        </p>
        {!scanning && <NotedLine digit={digit} />}
      </div>

      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
