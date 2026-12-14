"use client";

import gsap from "gsap";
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

export function CodeModal() {
  const puzzleId = useGameStore((s) => s.puzzle);
  if (!puzzleId) return null;
  return <CodeModalContent key={puzzleId} puzzleId={puzzleId} />;
}

function CodeModalContent({ puzzleId }: { puzzleId: PuzzleId }) {
  const puzzle = PUZZLES[puzzleId];
  const [value, setValue] = useState("");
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

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pending || !value) return;
    startTransition(async () => {
      const result = await checkAnswer({ puzzleId, answer: value });
      if (result.ok) {
        const store = useGameStore.getState();
        store.setFlags(result.unlock);
        store.closePuzzle();
        store.showMessage("Clic ! Le cadenas s'ouvre.");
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

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <form
        ref={panelRef}
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="puzzle-title"
        className="w-full max-w-sm rounded-2xl bg-zinc-900 p-6 text-white shadow-2xl"
      >
        <h2 id="puzzle-title" className="text-xl font-semibold">
          {puzzle.title}
        </h2>
        <p className="mt-1 text-sm text-white/70">{puzzle.prompt}</p>
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => {
            setWrong(false);
            setValue(
              isCode ? e.target.value.replace(/\D/g, "") : e.target.value,
            );
          }}
          inputMode={isCode ? "numeric" : "text"}
          maxLength={length}
          autoComplete="off"
          aria-label="Réponse"
          aria-invalid={wrong}
          className={`mt-4 w-full rounded-lg border bg-black/40 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] outline-none focus:border-amber-400 ${
            wrong ? "border-red-500" : "border-white/20"
          }`}
        />
        <p className="mt-2 h-5 text-sm text-red-400" aria-live="polite">
          {wrong ? "Ça ne s'ouvre pas…" : ""}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={closePuzzle}
            className="rounded-lg px-4 py-2 text-sm text-white/70 hover:bg-white/10"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={
              pending ||
              !value ||
              (length !== undefined && value.length !== length)
            }
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black disabled:opacity-40"
          >
            {pending ? "…" : "Valider"}
          </button>
        </div>
      </form>
    </div>
  );
}
