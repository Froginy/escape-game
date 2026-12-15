"use server";

import { z } from "zod";
import { LEVELS } from "@/components/robot/levels";
import { programWins } from "@/components/robot/simulate";
import { rewardFor } from "@/server/rewards";

export type ClaimRewardResult = { ok: true; code: string } | { ok: false };

const ids = z.array(z.string().max(8)).max(20);
const inputSchema = z.strictObject({
  minigameId: z.literal("robot"),
  programs: z
    .array(
      z.strictObject({
        program: ids,
        bodies: z.record(z.string().max(8), ids),
      }),
    )
    .length(LEVELS.length),
});

/**
 * End of the robot mini-game: replays the player's programs on the server and
 * hands out the code only if every level is really solved. The code itself
 * comes from an environment variable (`src/server/rewards.ts`).
 */
export async function claimReward(input: unknown): Promise<ClaimRewardResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { minigameId, programs } = parsed.data;
  if (!programs.every((p, i) => programWins(LEVELS[i], p)))
    return { ok: false };
  const code = rewardFor(minigameId);
  return code ? { ok: true, code } : { ok: false };
}
