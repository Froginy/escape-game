"use server";

import { z } from "zod";
import { type VerifyResult, verifyAnswer } from "@/server/answers";

export type CheckAnswerResult = VerifyResult;

const inputSchema = z.strictObject({
  puzzleId: z.string().min(1).max(64),
  answer: z.string().max(200),
});

/**
 * Validates a puzzle answer on the server. Returns only success/failure, the
 * flags to unlock and the digit of the clue it solves, if any: the expected
 * answer never leaves the server.
 */
export async function checkAnswer(input: unknown): Promise<CheckAnswerResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  return verifyAnswer(parsed.data.puzzleId, parsed.data.answer);
}
