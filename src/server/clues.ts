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
