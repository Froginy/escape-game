"use client";

import { useCallback, useEffect, useState } from "react";
import { checkAnswer } from "@/app/actions/check-answer";
import { focusProfile } from "@/app/actions/focus-profile";
import { photoUrl } from "@/game/assets";
import { APERTURE_STOPS } from "@/game/camera";
import { useGameStore } from "@/game/store";
import { CloseButton } from "../ui/CloseButton";
import { NotedLine } from "../ui/Notebook";
import { playShutter } from "./sounds";

const STOPS = APERTURE_STOPS;
const START = STOPS.indexOf("8");

/** Screen of the camera in the photo, in % of the photo. */
const LCD = { left: 25.2, top: 37.6, width: 33.2, height: 37.4 };
/** Main dial on top, next to the shutter button. */
const DIAL = { left: 62.5, top: 15.5, width: 12, height: 9 };
const PHOTO_RATIO = 2496 / 1662;

type Phase = "live" | "shooting" | "review";
type Shot = { sharp: boolean; digit: string | null };

/** Blur of the live view at its worst, in container units. */
const MAX_BLUR = 1.6;

/**
 * Back of the studio camera (photo taken on the spot): the player turns the
 * main dial and the live view gets sharper or blurrier as they go, then
 * shoots. The blur of each aperture comes from the server (`focusProfile`)
 * and the shot is checked there too: the right aperture is not in the code.
 */
export function CameraView() {
  const close = useGameStore((s) => s.closeDevice);
  const found = useGameStore((s) => s.clues.ouverture);
  const [stop, setStop] = useState(START);
  const [phase, setPhase] = useState<Phase>("live");
  const [shot, setShot] = useState<Shot | null>(null);
  const [showAperture, setShowAperture] = useState(false);
  // Blur per stop; fully blurred until the server answers.
  const [profile, setProfile] = useState<number[] | null>(null);

  useEffect(() => {
    let alive = true;
    focusProfile()
      .then((levels) => alive && setProfile(levels))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const turn = useCallback(
    (step: number) => {
      if (phase === "shooting") return;
      setPhase("live");
      setShot(null);
      setShowAperture(true);
      setStop((s) => Math.min(STOPS.length - 1, Math.max(0, s + step)));
    },
    [phase],
  );

  const shoot = useCallback(async () => {
    if (phase === "shooting") return;
    setPhase("shooting");
    setShot(null);
    playShutter();
    const [result] = await Promise.all([
      checkAnswer({ puzzleId: "ouverture", answer: STOPS[stop] }).catch(
        () => ({ ok: false }) as const,
      ),
      new Promise((resolve) => setTimeout(resolve, 380)),
    ]);
    const digit = result.ok && result.clue ? result.clue.digit : null;
    if (digit) useGameStore.getState().addClue("ouverture", digit);
    setShot({ sharp: result.ok, digit });
    setPhase("review");
  }, [phase, stop]);

  // The aperture readout fades out a moment after the last turn.
  useEffect(() => {
    if (!showAperture) return;
    const id = window.setTimeout(() => setShowAperture(false), 1400);
    return () => clearTimeout(id);
  }, [showAperture]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") turn(1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") turn(-1);
      else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        void shoot();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, turn, shoot]);

  const photo = photoUrl("appareil-arriere");
  const blur = (profile?.[stop] ?? 1) * MAX_BLUR;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Appareil photo"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/90 p-3"
    >
      <div
        className="relative overflow-hidden rounded-xl shadow-[0_20px_60px_rgb(0_0_0/0.6)]"
        style={{
          width: `min(96vw, calc(78vh * ${PHOTO_RATIO}))`,
          aspectRatio: PHOTO_RATIO,
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
        <img src={photo} alt="" className="absolute inset-0 size-full" />

        {/* Screen: the same photo, clipped, under our own displays. */}
        <div
          className="absolute overflow-hidden rounded-[3px] bg-black"
          style={{
            left: `${LCD.left}%`,
            top: `${LCD.top}%`,
            width: `${LCD.width}%`,
            height: `${LCD.height}%`,
            containerType: "size",
          }}
        >
          {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
          <img
            src={photo}
            alt=""
            className="absolute max-w-none transition-[filter,opacity] duration-300 ease-out"
            style={{
              width: `${(100 / LCD.width) * 100}%`,
              left: `${(-LCD.left / LCD.width) * 100}%`,
              top: `${(-LCD.top / LCD.height) * 100}%`,
              // The lens "breathes" from one aperture to the next.
              filter: `blur(${blur.toFixed(2)}cqw) saturate(${1 - blur * 0.12})`,
              opacity: phase === "shooting" ? 0 : 1,
            }}
          />
          {/* Two-line top bar, over the photo's "no card" warning. */}
          <div className="absolute inset-x-0 top-0 flex h-[27%] flex-col justify-center gap-[1.5cqh] bg-[#050505] px-[3cqw] font-sans text-[6cqh] leading-none text-white">
            <div className="flex items-center justify-between">
              <span className="rounded-[0.6cqw] border border-white/80 px-[1cqw] py-[0.4cqh]">
                Av
              </span>
              <span className="tabular-nums">F{STOPS[stop]}</span>
              <span>ISO 400</span>
            </div>
            <div className="flex items-center justify-between text-[5cqh] text-white/75">
              <span>ONE SHOT</span>
              <span>AWB</span>
              <span>▮▮▮</span>
            </div>
          </div>
          {showAperture && phase === "live" && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="rounded-[1cqw] bg-black/60 px-[3cqw] py-[1cqh] font-sans text-[16cqh] text-white tabular-nums">
                F{STOPS[stop]}
              </span>
            </div>
          )}
          {phase === "review" && shot && (
            <div
              className="absolute inset-x-0 bottom-[16%] flex justify-center font-sans text-[7cqh] font-semibold"
              style={{ color: shot.sharp ? "#9dff9d" : "#ffb3a3" }}
            >
              <span className="rounded-[1cqw] bg-black/75 px-[2.5cqw] py-[0.8cqh]">
                {shot.sharp ? "✓ Photo nette" : "Photo floue"}
              </span>
            </div>
          )}
          {/* Bottom bar: exposure readouts. */}
          <div className="absolute inset-x-0 bottom-0 flex h-[13%] items-center justify-around bg-black/90 font-sans text-[5.5cqh] text-white tabular-nums">
            <span>1/60</span>
            <span>F{STOPS[stop]}</span>
            <span>±0</span>
            <span className="text-[#7fd6ff]">AUTO</span>
          </div>
        </div>

        {/* Main dial: click left half/right half, or scroll on it. */}
        <div
          className="absolute flex"
          style={{
            left: `${DIAL.left}%`,
            top: `${DIAL.top}%`,
            width: `${DIAL.width}%`,
            height: `${DIAL.height}%`,
          }}
          onWheel={(e) => turn(e.deltaY > 0 ? 1 : -1)}
        >
          <button
            type="button"
            aria-label="Ouvrir le diaphragme"
            onClick={() => turn(-1)}
            className="flex-1 cursor-pointer rounded-l-full hover:bg-white/15"
          />
          <button
            type="button"
            aria-label="Fermer le diaphragme"
            onClick={() => turn(1)}
            className="flex-1 cursor-pointer rounded-r-full hover:bg-white/15"
          />
        </div>
      </div>

      <div className="panel flex w-[min(600px,100%)] flex-wrap items-center justify-center gap-x-6 gap-y-3 px-6 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => turn(-1)}
            disabled={stop === 0}
            aria-label="Ouverture plus grande"
            className="size-11 cursor-pointer rounded-full border-[1.5px] border-gold font-display text-2xl hover:bg-moss disabled:opacity-30"
          >
            −
          </button>
          <span className="w-24 text-center font-display text-2xl font-semibold tabular-nums">
            f/{STOPS[stop]}
          </span>
          <button
            type="button"
            onClick={() => turn(1)}
            disabled={stop === STOPS.length - 1}
            aria-label="Ouverture plus petite"
            className="size-11 cursor-pointer rounded-full border-[1.5px] border-gold font-display text-2xl hover:bg-moss disabled:opacity-30"
          >
            +
          </button>
        </div>
        <button
          type="button"
          onClick={() => void shoot()}
          disabled={phase === "shooting"}
          className="cursor-pointer rounded-full bg-gold px-7 py-3 font-display text-xl font-bold text-night hover:bg-cream disabled:opacity-60"
        >
          Déclencher
        </button>
        <div className="basis-full text-center">
          {phase === "review" && shot?.sharp ? (
            <NotedLine digit={shot.digit} />
          ) : found ? (
            <NotedLine digit={found} />
          ) : (
            <p className="text-[15px] text-sage">
              Molette ou flèches : ouverture · Espace : déclencher
            </p>
          )}
        </div>
      </div>

      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
