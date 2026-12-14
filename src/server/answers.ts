import "server-only";
import type { Flag, PuzzleId } from "@/game/types";

/**
 * Puzzle answers. This module must never reach the client bundle: the
 * `server-only` import makes the build fail if a client component imports it.
 * Several accepted answers are allowed; they are normalized like the input.
 */
const ANSWERS: Record<PuzzleId, { accepted: string[]; unlock: Flag[] }> = {
  "cadenas-b": { accepted: ["1234"], unlock: ["cadenas-ouvert"] },
};

/** Lowercase, strip accents, collapse whitespace. */
export function normalizeAnswer(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function verifyAnswer(
  puzzleId: string,
  answer: string,
): { ok: true; unlock: Flag[] } | { ok: false } {
  if (!Object.hasOwn(ANSWERS, puzzleId)) return { ok: false };
  const entry = ANSWERS[puzzleId as PuzzleId];
  const given = normalizeAnswer(answer);
  const match = entry.accepted.some((a) => normalizeAnswer(a) === given);
  return match ? { ok: true, unlock: entry.unlock } : { ok: false };
}
