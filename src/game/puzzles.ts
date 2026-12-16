import type { PuzzleId } from "./types";

/**
 * Public side of the puzzles: what the player sees.
 * Answers and the flags they unlock live in src/server/answers.ts, never here.
 */
export type PuzzleConfig = {
  title: string;
  prompt: string;
  input:
    | { kind: "code"; length: number }
    /** 3D padlock. Its wheels only go from 1 to 9: no 0 in the answer. */
    | { kind: "padlock"; wheels: number }
    | { kind: "text" };
  /** Message once solved (default: the padlock opens). */
  solved?: string;
};

export const PUZZLES: Record<PuzzleId, PuzzleConfig> = {
  "cadenas-b": {
    title: "Cadenas à code",
    prompt: "Faites tourner les quatre molettes.",
    input: { kind: "padlock", wheels: 4 },
  },
  // Answered with the camera of the studio (components/devices/CameraView).
  ouverture: {
    title: "Appareil photo",
    prompt: "Réglez l'ouverture, puis déclenchez.",
    input: { kind: "text" },
  },
  // Answered with the coffee machine of the hall (devices/CoffeeMachine).
  cafe: {
    title: "Machine à café",
    prompt: "Choisissez votre boisson.",
    input: { kind: "text" },
  },
  coffre: {
    title: "Coffre-fort",
    prompt: "Six chiffres, dans le bon ordre.",
    input: { kind: "code", length: 6 },
    solved:
      "Bip, bip… clac ! La porte du coffre s'ouvre. Il y a quelque chose dedans.",
  },
};
