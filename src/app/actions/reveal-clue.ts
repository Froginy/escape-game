"use server";

import { z } from "zod";
import type { ClueId } from "@/game/types";
import { clueDigit } from "@/server/clues";

export type RevealClueResult = { ok: true; digit: string } | { ok: false };

/**
 * Clues that are simply found (seen, scanned): their digit is given on
 * request. The others are earned through another action (claimReward,
 * checkAnswer), which checks the player's work first.
 */
const FOUND = [
  "batteries",
  "interro",
  "trioux",
  "affiche",
] as const satisfies readonly ClueId[];

const inputSchema = z.strictObject({ clueId: z.enum(FOUND) });

export async function revealClue(input: unknown): Promise<RevealClueResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const digit = clueDigit(parsed.data.clueId);
  return digit ? { ok: true, digit } : { ok: false };
}
