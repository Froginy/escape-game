"use client";

import gsap from "gsap";
import dynamic from "next/dynamic";
import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { checkAnswer } from "@/app/actions/check-answer";
import { PUZZLES } from "@/game/puzzles";
import { useGameStore } from "@/game/store";
import type { PuzzleId } from "@/game/types";
import { CloseButton } from "./CloseButton";

// three.js + R3F: loaded only when the player opens a padlock.
const Padlock = dynamic(() => import("../inspect/Padlock"), { ssr: false });

/** Time to watch the shackle open before the modal closes. */
const OPENING_MS = 1300;

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const KEY_CLASS =
  "h-[72px] cursor-pointer rounded-full border-[1.5px] border-gold font-display text-3xl font-semibold hover:bg-moss disabled:cursor-(--cursor-arrow) disabled:opacity-40";

export function CodeModal() {
  const puzzleId = useGameStore((s) => s.puzzle);
  if (!puzzleId) return null;
  return <CodeModalContent key={puzzleId} puzzleId={puzzleId} />;
}

function CodeModalContent({ puzzleId }: { puzzleId: PuzzleId }) {
  const puzzle = PUZZLES[puzzleId];
  const solvedText = puzzle.solved ?? "Clic ! Le cadenas s'ouvre.";
  const isPadlock = puzzle.input.kind === "padlock";
  const [value, setValue] = useState(
    puzzle.input.kind === "padlock" ? "1".repeat(puzzle.input.wheels) : "",
  );
  const [focusedWheel, setFocusedWheel] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLFormElement>(null);
  const closePuzzle = useGameStore((s) => s.closePuzzle);

  const isCode = puzzle.input.kind === "code";
  const length = puzzle.input.kind === "code" ? puzzle.input.length : undefined;

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePuzzle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePuzzle]);

  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(() => {
      closePuzzle();
      useGameStore.getState().showMessage(solvedText);
    }, OPENING_MS);
    return () => clearTimeout(timer);
  }, [opened, closePuzzle, solvedText]);

  const turnWheel = (wheel: number, digit: number) => {
    if (pending || opened) return;
    setWrong(false);
    setValue((v) => v.slice(0, wheel) + digit + v.slice(wheel + 1));
  };

  const change = (next: string) => {
    setWrong(false);
    setValue(isCode ? next.replace(/\D/g, "").slice(0, length) : next);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pending || opened || !value) return;
    startTransition(async () => {
      const result = await checkAnswer({ puzzleId, answer: value });
      if (result.ok) {
        const store = useGameStore.getState();
        store.setFlags(result.unlock);
        if (isPadlock) {
          setOpened(true);
          return;
        }
        store.closePuzzle();
        store.showMessage(solvedText);
      } else {
        setWrong(true);
        gsap.fromTo(
          panelRef.current,
          { x: -10 },
          { x: 0, duration: 0.4, ease: "elastic.out(1, 0.3)" },
        );
      }
    });
  };

  const digitKey = (digit: string) => (
    <button
      key={digit}
      type="button"
      onClick={() => change(value + digit)}
      className={KEY_CLASS}
    >
      {digit}
    </button>
  );

  return (
    <div className="fixed inset-0 z-40 flex overflow-y-auto bg-night/70 p-4">
      <form
        ref={panelRef}
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="puzzle-title"
        className={`panel relative m-auto flex w-full flex-col gap-3.5 p-6 lining-nums ${isPadlock ? "max-w-[520px]" : "max-w-[340px]"}`}
      >
        <CloseButton
          onClick={closePuzzle}
          className="absolute right-2.5 top-2.5"
        />
        <h2
          id="puzzle-title"
          className="pr-16 font-display text-2xl font-semibold"
        >
          {puzzle.title}
        </h2>
        <p className="pr-16 text-sm text-cream/80">{puzzle.prompt}</p>
        <p
          className={`font-display text-sm font-semibold tracking-[0.25em] uppercase ${wrong ? "text-red-300" : "text-sage"}`}
          aria-live="polite"
        >
          {wrong
            ? "Ça ne s'ouvre pas…"
            : isCode || isPadlock
              ? "Entrer le code"
              : "Votre réponse"}
        </p>
        {puzzle.input.kind === "padlock" ? (
          <>
            <div className="relative h-[min(380px,50vh)]">
              <Padlock
                value={value}
                focusedWheel={focusedWheel}
                opened={opened}
                onChange={turnWheel}
              />
              {/* Keyboard and screen reader access to the 3D wheels */}
              {[...value].map((digit, index) => (
                <input
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed wheel positions
                  key={index}
                  ref={index === 0 ? inputRef : undefined}
                  type="range"
                  min={1}
                  max={9}
                  value={digit}
                  onChange={(e) => turnWheel(index, e.target.valueAsNumber)}
                  onFocus={(e) =>
                    setFocusedWheel(
                      e.target.matches(":focus-visible") ? index : null,
                    )
                  }
                  onKeyDown={(e) => {
                    setFocusedWheel(index);
                    // Range inputs do not submit their form on Enter.
                    if (e.key === "Enter") panelRef.current?.requestSubmit();
                  }}
                  onBlur={() => setFocusedWheel(null)}
                  aria-label={`Molette ${index + 1}`}
                  className="sr-only"
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={pending || opened}
              className={`${KEY_CLASS} bg-gold text-[22px] text-night hover:bg-cream`}
            >
              {pending ? "…" : "Ouvrir"}
            </button>
          </>
        ) : (
          <>
            <div
              className={`relative flex h-[78px] items-center justify-center rounded-xl border bg-night font-display font-semibold text-gold focus-within:ring-2 focus-within:ring-gold/60 ${
                wrong ? "border-red-400" : "border-gold"
              }`}
            >
              {length !== undefined && (
                <span
                  aria-hidden="true"
                  className="text-[44px] leading-none tracking-[0.4em] indent-[0.4em]"
                >
                  {value.padEnd(length, "_")}
                </span>
              )}
              {/* In code mode the real input is invisible, under the digits above. */}
              <input
                ref={inputRef}
                value={value}
                onChange={(e) => change(e.target.value)}
                inputMode={isCode ? "none" : "text"}
                maxLength={length}
                autoComplete="off"
                aria-label="Réponse"
                aria-invalid={wrong}
                className={`absolute inset-0 w-full px-4 text-center text-3xl outline-none ${isCode ? "opacity-0" : ""}`}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {isCode && DIGITS.map(digitKey)}
              <button
                type="button"
                onClick={() => change("")}
                aria-label="Effacer"
                className={`${KEY_CLASS} text-sage`}
              >
                C
              </button>
              {isCode && digitKey("0")}
              <button
                type="submit"
                disabled={
                  pending ||
                  !value ||
                  (length !== undefined && value.length !== length)
                }
                className={`${KEY_CLASS} bg-gold text-[22px] text-night hover:bg-cream ${isCode ? "" : "col-span-2"}`}
              >
                {pending ? "…" : "OK"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
