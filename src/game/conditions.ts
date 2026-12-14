import type { Condition, GameStateSnapshot } from "./types";

export function evaluate(
  condition: Condition | undefined,
  state: GameStateSnapshot,
): boolean {
  if (!condition) return true;
  if ("flag" in condition) return state.flags.includes(condition.flag);
  if ("notFlag" in condition) return !state.flags.includes(condition.notFlag);
  if ("hasItem" in condition)
    return state.inventory.includes(condition.hasItem);
  if ("all" in condition) return condition.all.every((c) => evaluate(c, state));
  return condition.any.some((c) => evaluate(c, state));
}
