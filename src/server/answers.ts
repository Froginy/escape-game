import "server-only";
import { z } from "zod";
import {
  type ClueId,
  type Flag,
  PUZZLE_IDS,
  type PuzzleId,
} from "@/game/types";
import { clueDigit, finalCode } from "./clues";
import { envJson } from "./env-json";

/**
 * What solving a puzzle gives: flags, and possibly the digit of a clue.
 * `demo`: accepted answers of the demo puzzles, kept in the code on purpose.
 * `derived`: answer computed from other secrets (the safe: clue digits in
 * the timetable order), when `PUZZLE_ANSWERS` has none.
 * Real answers come from the `PUZZLE_ANSWERS` environment variable (JSON,
 * puzzle id → accepted answers), never from the code: the repo is public.
 * This module must never reach the client bundle (`server-only`).
 */
const PUZZLES: Record<
  PuzzleId,
  {
    unlock: Flag[];
    clue?: ClueId;
    demo?: string[];
    derived?: () => string | null;
  }
> = {
  "cadenas-b": { unlock: ["cadenas-ouvert"], demo: ["1234"] },
  // Studio camera: aperture that gives a sharp picture of the cone.
  ouverture: { unlock: [], clue: "ouverture" },
  // Safe of Fatima's office: the six digits, in the timetable order.
  coffre: { unlock: ["coffre-ouvert"], derived: finalCode },
  // Coffee machine of the hall: Fatima's favourite drink drops her keys.
  cafe: { unlock: ["cles-tombees"] },
};

const answers = envJson(
  "PUZZLE_ANSWERS",
  z.partialRecord(z.enum(PUZZLE_IDS), z.array(z.string().min(1)).min(1)),
  {},
);

/** Lowercase, strip accents, collapse whitespace. */
export function normalizeAnswer(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export type VerifyResult =
  | { ok: true; unlock: Flag[]; clue?: { id: ClueId; digit: string } }
  | { ok: false };

/** Whether `answer` is one of the accepted answers of a puzzle. */
export function isAccepted(puzzleId: PuzzleId, answer: string): boolean {
  const entry = PUZZLES[puzzleId];
  const derived = entry.derived?.();
  const accepted =
    answers()[puzzleId] ??
    (derived ? [derived] : undefined) ??
    entry.demo ??
    [];
  const given = normalizeAnswer(answer);
  return accepted.some((a) => normalizeAnswer(a) === given);
}

export function verifyAnswer(puzzleId: string, answer: string): VerifyResult {
  if (!Object.hasOwn(PUZZLES, puzzleId)) return { ok: false };
  const id = puzzleId as PuzzleId;
  const entry = PUZZLES[id];
  if (!isAccepted(id, answer)) return { ok: false };
  if (!entry.clue) return { ok: true, unlock: entry.unlock };
  const digit = clueDigit(entry.clue);
  // Right answer but no digit configured: say so rather than give nothing.
  if (!digit) return { ok: false };
  return { ok: true, unlock: entry.unlock, clue: { id: entry.clue, digit } };
}
