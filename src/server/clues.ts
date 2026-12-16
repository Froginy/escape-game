import "server-only";
import { z } from "zod";
import { CLUE_IDS, type ClueId } from "@/game/types";
import { envJson } from "./env-json";

/*
 * One digit of the final code per clue. The repo is public: the digits live
 * in the `CLUE_DIGITS` environment variable (JSON, e.g. {"robot":"5"}), never
 * in the code.
 */
const digits = envJson(
  "CLUE_DIGITS",
  z.partialRecord(z.enum(CLUE_IDS), z.string().regex(/^\d$/)),
  {},
);

export function clueDigit(clue: ClueId): string | null {
  return digits()[clue] ?? null;
}

/*
 * Order of the clues in the code of the safe, given by the timetable of the
 * casiers: `CODE_ORDER` (JSON array of the six clue ids, each once). Not in
 * the code either: with the digits, it is the answer of the safe.
 */
const order = envJson(
  "CODE_ORDER",
  z
    .array(z.enum(CLUE_IDS))
    .length(CLUE_IDS.length)
    .refine((ids) => new Set(ids).size === ids.length, "ids en double"),
  [],
);

export function codeOrder(): ClueId[] {
  return order();
}

/** Code of the safe: the digits in the order of the timetable. */
export function finalCode(): string | null {
  const ids = order();
  if (ids.length === 0) return null;
  const code = ids.map(clueDigit);
  return code.every((d) => d !== null) ? code.join("") : null;
}
