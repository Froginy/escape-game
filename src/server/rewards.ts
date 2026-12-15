import "server-only";
import { z } from "zod";
import { MINIGAME_IDS, type MinigameId } from "@/game/types";

/*
 * Codes handed out at the end of a mini-game. They are puzzle answers, and the
 * repo is public: they live in the `MINIGAME_REWARDS` environment variable
 * (JSON, e.g. {"robot":"4821"}), set in Vercel and in an uncommitted
 * `.env.local` in development. Never in the code.
 */
const rewardsSchema = z.partialRecord(z.enum(MINIGAME_IDS), z.string().min(1));

let cache: Partial<Record<MinigameId, string>> | null = null;

function rewards(): Partial<Record<MinigameId, string>> {
  if (cache) return cache;
  const raw = process.env.MINIGAME_REWARDS;
  if (!raw) return {};
  try {
    cache = rewardsSchema.parse(JSON.parse(raw));
  } catch {
    console.error("MINIGAME_REWARDS : JSON invalide");
    cache = {};
  }
  return cache;
}

export function rewardFor(minigame: MinigameId): string | null {
  return rewards()[minigame] ?? null;
}
