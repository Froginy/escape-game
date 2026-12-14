import type { PuzzleId } from "./types";

/**
 * Public side of the puzzles: what the player sees.
 * Answers and the flags they unlock live in src/server/answers.ts, never here.
 */
export type PuzzleConfig = {
  title: string;
  prompt: string;
  input: { kind: "code"; length: number } | { kind: "text" };
};

export const PUZZLES: Record<PuzzleId, PuzzleConfig> = {
  "cadenas-b": {
    title: "Cadenas à code",
    prompt: "Un vieux cadenas à quatre molettes.",
    input: { kind: "code", length: 4 },
  },
};
