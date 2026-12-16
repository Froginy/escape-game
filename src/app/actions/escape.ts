"use server";

import { updateTag } from "next/cache";
import { currentPlayer } from "@/server/auth";
import { grantProof, proofIssuedAt } from "@/server/proof";
import { finishRun, LEADERBOARD_TAG } from "@/server/runs";

export type EscapeResult = { ok: true; durationMs: number } | { ok: false };

/**
 * The badge reader of the exit. The badge comes from the safe: the player is
 * let out only if the server itself accepted the safe's code (proof
 * "coffre") during this run. Stops the clock, grants the proof "sortie" that
 * opens the end screen, and refreshes the leaderboard.
 */
export async function escapeDoor(): Promise<EscapeResult> {
  const player = await currentPlayer();
  if (!player) return { ok: false };
  const safeOpenedAt = await proofIssuedAt("coffre");
  if (safeOpenedAt === null) return { ok: false };
  const durationMs = await finishRun(player.id, safeOpenedAt);
  if (durationMs === null) return { ok: false };
  await grantProof("sortie");
  updateTag(LEADERBOARD_TAG);
  return { ok: true, durationMs };
}
