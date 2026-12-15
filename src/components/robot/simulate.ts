import type { Dir, Level } from "./levels";

/** A player's program: top-level block ids, and the content of each loop. */
export type Program = { program: string[]; bodies: Record<string, string[]> };

const DELTA: Record<Dir, [number, number]> = {
  U: [-1, 0],
  D: [1, 0],
  L: [0, -1],
  R: [0, 1],
};

function find(level: Level, ch: string): [number, number] | null {
  for (let r = 0; r < level.grid.length; r++) {
    const c = level.grid[r].indexOf(ch);
    if (c >= 0) return [r, c];
  }
  return null;
}

/**
 * Replays a program like the game does: every block used exactly once, no
 * loop inside a loop, no wall hit, ends on the target. Pure (no React, no
 * DOM): the server runs it to check a win before handing out the code.
 */
export function programWins(level: Level, { program, bodies }: Program) {
  const byId = new Map(level.blocks.map((b) => [b.id, b]));
  const used = [...program, ...program.flatMap((id) => bodies[id] ?? [])];
  if (used.length !== byId.size || new Set(used).size !== used.length) {
    return false;
  }
  if (!used.every((id) => byId.has(id))) return false;
  for (const id of Object.keys(bodies)) {
    if (bodies[id].length && byId.get(id)?.type !== "repeat") return false;
    if (!program.includes(id) && bodies[id].length) return false;
    if (bodies[id].some((child) => byId.get(child)?.type === "repeat")) {
      return false;
    }
  }

  const start = find(level, "R");
  const target = find(level, "T");
  if (!start || !target) return false;
  const size = level.grid.length;
  let [r, c] = start;
  const steps = program.flatMap((id) => {
    const block = byId.get(id);
    if (block?.type !== "repeat") return [id];
    return Array.from({ length: block.n }, () => bodies[id] ?? []).flat();
  });
  for (const id of steps) {
    const block = byId.get(id);
    if (block?.type !== "move") continue;
    for (let k = 0; k < block.n; k++) {
      r += DELTA[block.dir][0];
      c += DELTA[block.dir][1];
      if (r < 0 || c < 0 || r >= size || c >= size) return false;
      if (level.grid[r][c] === "#") return false;
    }
  }
  return r === target[0] && c === target[1];
}
