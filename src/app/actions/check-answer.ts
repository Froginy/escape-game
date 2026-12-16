"use server";

import { z } from "zod";
import { type VerifyResult, verifyAnswer } from "@/server/answers";
import { grantProof } from "@/server/proof";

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
  const result = verifyAnswer(parsed.data.puzzleId, parsed.data.answer);
  // The safe holds the badge of the exit: remember, server-side, it was opened.
  if (result.ok && parsed.data.puzzleId === "coffre")
    await grantProof("coffre");
  return result;
}
