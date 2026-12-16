"use server";

import { currentPlayer } from "@/server/auth";
import { clearProofs } from "@/server/proof";
import { startOrResumeRun } from "@/server/runs";

export type RunStart = { ok: true; elapsedMs: number } | { ok: false };

/**
 * Called when the game opens: starts the player's run, or resumes the open
 * one (a reload does not reset the clock). The time is the server's.
 */
export async function startRun(): Promise<RunStart> {
  const player = await currentPlayer();
  if (!player) return { ok: false };
  const { elapsedMs, created } = await startOrResumeRun(player.id);
  if (created) await clearProofs();
  return { ok: true, elapsedMs };
}
