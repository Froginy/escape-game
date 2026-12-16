"use server";

import { type HintId, isHintId } from "@/game/hints";
import { currentPlayer } from "@/server/auth";
import { clearProofs } from "@/server/proof";
import { resumeRun, runHints, startOrResumeRun } from "@/server/runs";

export type RunStart =
  | { ok: true; running: true; elapsedMs: number; hints: HintId[] }
  /** No run open yet: the intro plays, then `startRun({ create: true })`. */
  | { ok: true; running: false }
  | { ok: false };

/**
 * Called when the game opens with `create: false`: resumes the open run (a
 * reload does not reset the clock, nor the hints already given), or says
 * there is none. With `create: true`, after the intro: starts the run, the
 * clock starting now. The time is the server's.
 */
export async function startRun(input: { create: boolean }): Promise<RunStart> {
  const create = input?.create === true;
  const player = await currentPlayer();
  if (!player) return { ok: false };
  if (!create) {
    const elapsedMs = await resumeRun(player.id);
    if (elapsedMs === null) return { ok: true, running: false };
    const hints = (await runHints(player.id)).filter(isHintId);
    return { ok: true, running: true, elapsedMs, hints };
  }
  const { elapsedMs, created } = await startOrResumeRun(player.id);
  if (created) await clearProofs();
  const hints = created ? [] : (await runHints(player.id)).filter(isHintId);
  return { ok: true, running: true, elapsedMs, hints };
}
