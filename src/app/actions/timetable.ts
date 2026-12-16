"use server";

import type { ClueId } from "@/game/types";
import { codeOrder } from "@/server/clues";

export type TimetableResult = { ok: true; order: ClueId[] } | { ok: false };

/**
 * Order of the six key lessons of the timetable (casiers), one per clue.
 * What the poster shows anyway, so served as is; it stays out of the code
 * (`CODE_ORDER`) because with the digits it gives the code of the safe.
 */
export async function timetable(): Promise<TimetableResult> {
  const order = codeOrder();
  return order.length > 0 ? { ok: true, order } : { ok: false };
}
