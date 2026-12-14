"use server";

import { z } from "zod";
import type { Flag } from "@/game/types";
import { verifyAnswer } from "@/server/answers";

export type CheckAnswerResult = { ok: true; unlock: Flag[] } | { ok: false };

const inputSchema = z.strictObject({
  puzzleId: z.string().min(1).max(64),
  answer: z.string().max(200),
});

/**
 * Validates a puzzle answer on the server. Returns only success/failure and the
 * flags to unlock: the expected answer never leaves the server.
 */
export async function checkAnswer(input: unknown): Promise<CheckAnswerResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  return verifyAnswer(parsed.data.puzzleId, parsed.data.answer);
}
