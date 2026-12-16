"use server";

import { type HintId, isHintId, MAX_HINTS } from "@/game/hints";
import { currentPlayer } from "@/server/auth";
import { addRunHint } from "@/server/runs";

export type HintResult =
  | { ok: true; hints: HintId[] }
  | { ok: false; reason: "session" | "refused" };

/**
 * Spends one of the run's hints on `hint` (chosen by the client from the
 * player's progress: hints carry no answer). The server only counts them.
 */
export async function takeHint(hint: string): Promise<HintResult> {
  if (!isHintId(hint)) return { ok: false, reason: "refused" };
  const player = await currentPlayer();
  if (!player) return { ok: false, reason: "session" };
  const hints = await addRunHint(player.id, hint, MAX_HINTS);
  if (!hints) return { ok: false, reason: "refused" };
  return { ok: true, hints: hints.filter(isHintId) };
}
