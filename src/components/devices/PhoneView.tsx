"use client";

import { useEffect, useState } from "react";
import { useGameStore } from "@/game/store";
import { CloseButton } from "../ui/CloseButton";

const SCAN_MS = 1300;

/**
 * The QR code stuck on the electrical room: the phone scans it, then opens
 * the profile of F. Armenia, whose bio points to the timetable. Nothing
 * secret here: it only says where to look.
 */
export function PhoneView() {
  const close = useGameStore((s) => s.closeDevice);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => setScanning(false), SCAN_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [close]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Téléphone"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="relative flex h-[min(88vh,720px)] w-[min(92vw,360px)] flex-col overflow-hidden rounded-[42px] border-[10px] border-[#111] bg-white font-[system-ui,sans-serif] text-[#111] shadow-[0_30px_80px_rgb(0_0_0/0.7)]">
        <div className="flex items-center justify-between px-6 pt-3 pb-1 text-[13px] font-semibold">
          <span>21:47</span>
          <span className="h-5 w-20 rounded-full bg-[#111]" />
          <span>▮▮▮ 12%</span>
        </div>

        {scanning ? (
          <div className="relative flex flex-1 items-center justify-center bg-[#1b1b1b]">
            <div className="relative size-48">
              {[
                "top-0 left-0 border-t-4 border-l-4",
                "top-0 right-0 border-t-4 border-r-4",
                "bottom-0 left-0 border-b-4 border-l-4",
                "bottom-0 right-0 border-b-4 border-r-4",
              ].map((corner) => (
                <span
                  key={corner}
                  className={`absolute size-10 rounded-sm border-white ${corner}`}
                />
              ))}
              <span className="absolute inset-x-2 top-1/2 h-0.5 animate-pulse bg-[#ff3b6b]" />
            </div>
            <p className="absolute bottom-10 text-[14px] text-white/80">
              Recherche d'un code QR…
            </p>
          </div>
        ) : (
          <div className="flex flex-1 animate-[notebook-open_0.4s_ease-out_both] flex-col overflow-y-auto bg-[#0c1014] text-white">
            <div className="flex items-center justify-between px-4 pt-3 pb-4">
              <span className="text-[28px] leading-none font-light">+</span>
              <p className="text-[16px] font-bold">frederic.armenia ⌄</p>
              <span className="text-[22px] leading-none">≡</span>
            </div>
            <div className="flex items-start gap-5 px-4">
              <div className="relative mt-7 shrink-0">
                <span className="absolute -top-8 -left-1 z-10 max-w-[96px] rounded-2xl bg-[#363a40] px-2.5 py-1 text-center text-[11px] leading-tight text-white/85">
                  Je n'arrive pas à choisir…
                </span>
                <IutLensAvatar />
              </div>
              <div className="flex flex-1 flex-col gap-2 pt-6">
                <p className="text-[15px] font-semibold">Le fred</p>
                <div className="flex justify-between text-[13px] leading-tight">
                  {["publications", "followers", "suivi(e)s"].map((label) => (
                    <p key={label}>
                      <span className="block text-[15px] font-semibold">0</span>
                      {label}
                    </p>
                  ))}
                </div>
              </div>
            </div>
            <p className="px-4 pt-3 text-[15px]">
              Regardez bien votre emploi du temps !
            </p>
            <div className="mt-4 grid grid-cols-4 border-b border-white/15 text-center text-[20px] text-white/60">
              {["▦", "▷", "⟲", "◫"].map((icon, i) => (
                <span
                  key={icon}
                  className={`py-2 ${i === 0 ? "border-b-2 border-white text-white" : ""}`}
                >
                  {icon}
                </span>
              ))}
            </div>
            <div className="flex flex-1 flex-col items-center justify-center gap-4 py-10">
              <span className="flex size-20 items-center justify-center rounded-full border-2 border-white text-[34px]">
                ◎
              </span>
              <p className="text-[24px] font-bold">Aucune publication</p>
            </div>
          </div>
        )}
      </div>

      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}

/** Round profile picture: the IUT Lens logo (drawn, not a photo). */
function IutLensAvatar() {
  return (
    <svg
      viewBox="0 0 100 100"
      className="size-[84px] rounded-full bg-white"
      aria-hidden="true"
    >
      <text
        x="22"
        y="44"
        fontSize="24"
        fontFamily="system-ui, sans-serif"
        fill="#111"
        letterSpacing="1"
      >
        IUT
      </text>
      {["#b4279a", "#b9d32b", "#f07c1a", "#e6176f", "#22b5a0"].map(
        (color, i) => (
          <rect
            key={color}
            x="68"
            y={24 + i * 5.2}
            width="5"
            height="4.2"
            fill={color}
          />
        ),
      )}
      <text
        x="20"
        y="76"
        fontSize="21"
        fontFamily="system-ui, sans-serif"
        fill="#111"
        letterSpacing="2"
      >
        LENS
      </text>
    </svg>
  );
}
