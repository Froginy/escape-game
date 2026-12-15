"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import s from "./game.module.css";
import {
  type Block,
  type Dir,
  HINTS,
  LEVELS,
  type Level,
  TIME_LIMIT,
} from "./levels";
import type { Program } from "./simulate";

const DELTA: Record<Dir, [number, number]> = {
  U: [-1, 0],
  D: [1, 0],
  L: [0, -1],
  R: [0, 1],
};
const ROT: Record<Dir, number> = { U: 0, R: 90, D: 180, L: 270 };
const WORD: Record<Dir, string> = {
  U: "haut",
  D: "bas",
  L: "gauche",
  R: "droite",
};
const STEP_MS = 260;

type Pos = [number, number];
type Status = "idle" | "running" | "crash" | "miss" | "win";
/** "top" = pile principale, sinon id d'une boucle. */
type Container = string;
const TOP = "top";

/* ---------------- icônes ---------------- */
const Arrow = ({ dir, size = 16 }: { dir: Dir; size?: number }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 16 16"
    style={{ transform: `rotate(${ROT[dir]}deg)` }}
  >
    <path
      d="M8 13V3M3.5 7.5 8 3l4.5 4.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const Flag = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16">
    <path
      d="M4 14V2.5h8l-2 3 2 3H4"
      fill="#3f8f5a"
      stroke="#2c6b42"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);
const LoopIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 16 16">
    <path
      d="M3 6.5h8.5l-2-2M13 9.5H4.5l2 2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const Hourglass = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
    <path
      d="M4 2h8M4 14h8M5 2c0 4 6 4 6 6s-6 2-6 6M11 2c0 4-6 4-6 6s6 2 6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);
const ResetIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16">
    <path
      d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3M4.5 2v3h3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const PlayIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 16 16">
    <path d="M5 3.5v9l7-4.5z" fill="currentColor" />
  </svg>
);

function find(level: Level, ch: string): Pos {
  for (let r = 0; r < level.grid.length; r++) {
    const c = level.grid[r].indexOf(ch);
    if (c >= 0) return [r, c];
  }
  return [0, 0];
}

const fmt = (t: number) =>
  `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;

/** Clickable block, also usable with the keyboard. */
const pressable = (action: () => void) => ({
  role: "button",
  tabIndex: 0,
  onClick: (e: React.MouseEvent) => {
    e.stopPropagation();
    action();
  },
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    action();
  },
});

/* ---------------- jeu ---------------- */
/**
 * `onWin` receives the winning program of each level: the host checks them on
 * the server before showing the code (no secret in the client).
 */
export default function RobotGame({
  onWin,
}: {
  onWin?: (programs: Program[]) => void;
}) {
  const [levelIdx, setLevelIdx] = useState(0);
  const solved = useRef<Program[]>([]);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [hintsLeft, setHintsLeft] = useState(HINTS);
  const [hintSlot, setHintSlot] = useState<HTMLDivElement | null>(null);
  const done = levelIdx >= LEVELS.length;

  useEffect(() => {
    if (!TIME_LIMIT || done) return;
    const id = window.setInterval(
      () => setTimeLeft((t) => Math.max(0, t - 1)),
      1000,
    );
    return () => clearInterval(id);
  }, [done]);

  function restart() {
    solved.current = [];
    setLevelIdx(0);
    setTimeLeft(TIME_LIMIT);
    setHintsLeft(HINTS);
  }

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={s.progress}>
          {LEVELS.map((l, i) => (
            <span
              key={l.name}
              className={`${s.step} ${i < levelIdx ? s.stepDone : i === levelIdx ? s.stepNow : ""}`}
            >
              {i < levelIdx ? "✓ " : ""}
              {l.name}
            </span>
          ))}
        </div>
        {TIME_LIMIT > 0 && (
          <div className={`${s.timer} ${timeLeft === 0 ? s.timerOut : ""}`}>
            <Hourglass /> {fmt(timeLeft)}
          </div>
        )}
        <div className={s.headerRight} ref={setHintSlot} />
      </header>

      {done ? (
        <Victory onRestart={restart} />
      ) : (
        <LevelView
          key={levelIdx}
          level={LEVELS[levelIdx]}
          index={levelIdx}
          hintsLeft={hintsLeft}
          hintSlot={hintSlot}
          onHintUsed={() => setHintsLeft((h) => h - 1)}
          onNext={(win) => {
            solved.current[levelIdx] = win;
            if (levelIdx === LEVELS.length - 1) onWin?.([...solved.current]);
            setLevelIdx((i) => i + 1);
          }}
        />
      )}
    </div>
  );
}

function LevelView({
  level,
  index,
  hintsLeft,
  hintSlot,
  onHintUsed,
  onNext,
}: {
  level: Level;
  index: number;
  hintsLeft: number;
  hintSlot: HTMLDivElement | null;
  onHintUsed: () => void;
  onNext: (win: Program) => void;
}) {
  const size = level.grid.length;
  const start = useMemo(() => find(level, "R"), [level]);
  const target = useMemo(() => find(level, "T"), [level]);
  const byId = useMemo(
    () =>
      Object.fromEntries(level.blocks.map((b) => [b.id, b])) as Record<
        string,
        Block
      >,
    [level],
  );
  const loopIds = useMemo(
    () => level.blocks.filter((b) => b.type === "repeat").map((b) => b.id),
    [level],
  );
  const emptyBodies = () =>
    Object.fromEntries(loopIds.map((id) => [id, [] as string[]]));

  const [reserve, setReserve] = useState<string[]>(
    level.blocks.map((b) => b.id),
  );
  const [program, setProgram] = useState<string[]>([]);
  const [bodies, setBodies] = useState<Record<string, string[]>>(emptyBodies);
  const [selected, setSelected] = useState<Container>(TOP);
  const [pos, setPos] = useState<Pos>(start);
  const [dir, setDir] = useState<Dir>("U");
  const [trail, setTrail] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTurn, setActiveTurn] = useState<Record<string, number>>({});
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [hinted, setHinted] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const running = status === "running";
  const locked = running || status === "win";
  const allPlaced = reserve.length === 0;

  function resetRobot() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPos(start);
    setDir("U");
    setTrail([]);
    setActiveId(null);
    setActiveTurn({});
    setStatus("idle");
  }

  /** Déplace un bloc vers la réserve, la pile principale ou une boucle (avant `beforeId`). */
  function moveBlock(id: string, to: "reserve" | Container, beforeId?: string) {
    if (locked) return;
    const block = byId[id];
    if (block.type === "repeat" && to !== TOP && to !== "reserve") to = TOP; // pas de boucle dans une boucle
    if (to !== TOP && to !== "reserve" && !program.includes(to)) to = TOP; // boucle pas encore posée
    if (status !== "idle") resetRobot();

    const without = (arr: string[]) => arr.filter((x) => x !== id);
    const insert = (arr: string[]) => {
      const a = without(arr);
      const i = beforeId ? a.indexOf(beforeId) : -1;
      if (i < 0) a.push(id);
      else a.splice(i, 0, id);
      return a;
    };

    // contenu d'une boucle renvoyée dans la réserve
    const freed = block.type === "repeat" && to === "reserve" ? bodies[id] : [];

    setProgram((p) => (to === TOP ? insert(p) : without(p)));
    setBodies((b) => {
      const nb: Record<string, string[]> = {};
      for (const k of Object.keys(b))
        nb[k] = to === k ? insert(b[k]) : without(b[k]);
      if (freed.length) nb[id] = [];
      return nb;
    });
    setReserve((r) => {
      const nr = to === "reserve" ? insert(r) : without(r);
      return [...nr, ...freed.filter((x) => !nr.includes(x))];
    });
    if (
      freed.length ||
      (block.type === "repeat" && to === "reserve" && selected === id)
    )
      setSelected(TOP);
    // après avoir posé une boucle par clic, les blocs suivants iront dedans
    if (block.type === "repeat" && to === TOP && !beforeId) setSelected(id);
  }

  function onDrop(
    e: React.DragEvent,
    to: "reserve" | Container,
    beforeId?: string,
  ) {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/plain");
    if (id && byId[id] && id !== beforeId) moveBlock(id, to, beforeId);
  }

  /* ----- indice ----- */
  type Place = [string, Container];
  const placements = (top: string[], bd: Record<string, string[]>): Place[] =>
    top.flatMap((id) => [
      [id, TOP] as Place,
      ...(bd[id] ?? []).map((c) => [c, id] as Place),
    ]);

  function giveHint() {
    if (hintsLeft <= 0 || locked) return;
    resetRobot();
    const solTop = level.solution.map((x) =>
      typeof x === "string" ? x : x.id,
    );
    const solBodies = Object.fromEntries(
      level.solution
        .filter((x) => typeof x !== "string")
        .map((x) => [x.id, x.body]),
    );
    const want = placements(solTop, solBodies);
    const have = placements(program, bodies);
    let k = 0;
    while (
      k < have.length &&
      have[k][0] === want[k][0] &&
      have[k][1] === want[k][1]
    )
      k++;
    const n = Math.min(want.length, Math.max(k + 1, hinted + 1));
    const nb = emptyBodies();
    const np: string[] = [];
    for (const [id, c] of want.slice(0, n)) (c === TOP ? np : nb[c]).push(id);
    const used = want.slice(0, n).map(([id]) => id);
    setProgram(np);
    setBodies(nb);
    setReserve(
      level.blocks.map((b) => b.id).filter((id) => !used.includes(id)),
    );
    setSelected(TOP);
    setHinted(n);
    onHintUsed();
  }

  /* ----- exécution ----- */
  function run() {
    if (!allPlaced || running) return;
    resetRobot();
    setStatus("running");

    let [r, c] = start;
    let t = 300;
    const schedule = (fn: () => void) => {
      timers.current.push(window.setTimeout(fn, t));
      t += STEP_MS;
    };

    // liste des pas : [id du bloc, boucle parente, tour]
    const steps: [string, string | null, number][] = [];
    for (const id of program) {
      const b = byId[id];
      if (b.type === "repeat") {
        for (let turn = 1; turn <= b.n; turn++)
          for (const child of bodies[id]) steps.push([child, id, turn]);
      } else steps.push([id, null, 0]);
    }

    for (const [id, loop, turn] of steps) {
      const b = byId[id];
      if (b.type !== "move") continue;
      schedule(() => {
        setActiveId(id);
        setActiveTurn(loop ? { [loop]: turn } : {});
        setDir(b.dir);
      });
      for (let k = 0; k < b.n; k++) {
        const nr = r + DELTA[b.dir][0];
        const nc = c + DELTA[b.dir][1];
        if (
          nr < 0 ||
          nc < 0 ||
          nr >= size ||
          nc >= size ||
          level.grid[nr][nc] === "#"
        ) {
          schedule(() => setStatus("crash"));
          return;
        }
        const from = `${r},${c}`;
        r = nr;
        c = nc;
        const cur: Pos = [r, c];
        schedule(() => {
          setTrail((tr) => [...tr, from]);
          setPos(cur);
        });
      }
    }
    const win = r === target[0] && c === target[1];
    schedule(() => {
      setActiveId(null);
      setActiveTurn({});
      setStatus(win ? "win" : "miss");
    });
  }

  const hasLoop = loopIds.length > 0;
  const message: Record<Status, string> = {
    idle: allPlaced
      ? "Programme prêt — lance le robot."
      : hasLoop
        ? `Assemble les blocs — certains doivent aller dans la boucle « répéter ».`
        : `Assemble les blocs dans le bon ordre pour atteindre le ${level.name}.`,
    running: "Le robot suit le programme…",
    crash: "Collision ! Le robot a heurté un obstacle.",
    miss: `Le robot n'a pas atteint le ${level.name}.`,
    win: `${level.name} récupéré.`,
  };

  /* ----- rendu des blocs ----- */
  const dragProps = (id: string, container: "reserve" | Container) => ({
    draggable: !locked,
    onDragStart: (e: React.DragEvent) => {
      e.stopPropagation();
      e.dataTransfer.setData("text/plain", id);
      e.dataTransfer.effectAllowed = "move";
    },
    onDragOver: (e: React.DragEvent) => {
      if (container === "reserve") return;
      e.preventDefault();
      e.stopPropagation();
      setDragOver(id);
    },
    onDragLeave: () => setDragOver((d) => (d === id ? null : d)),
    onDrop:
      container === "reserve"
        ? undefined
        : (e: React.DragEvent) => onDrop(e, container, id),
  });

  const ghost = (container: Container, label: string) => (
    <div
      className={`${s.ghost} ${selected === container ? s.ghostOn : ""} ${dragOver === `end:${container}` ? s.ghostHover : ""}`}
      {...pressable(() => setSelected(container))}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(`end:${container}`);
      }}
      onDragLeave={() =>
        setDragOver((d) => (d === `end:${container}` ? null : d))
      }
      onDrop={(e) => onDrop(e, container)}
      title="Cliquer pour ajouter les prochains blocs ici"
    >
      {selected === container ? "▸ " : ""}
      {label}
    </div>
  );

  const renderBlock = (
    id: string,
    container: "reserve" | Container,
    z: number,
  ) => {
    const b = byId[id];
    const inProgram = container !== "reserve";
    const style = { zIndex: z } as React.CSSProperties;

    if (b.type === "repeat") {
      const children = bodies[id] ?? [];
      const turn = activeTurn[id];
      return (
        <div
          key={id}
          className={`${s.loop} ${dragOver === id ? s.dropBefore : ""}`}
          style={style}
          {...dragProps(id, container)}
        >
          <div
            className={`${s.loopHead} ${turn ? s.loopActive : ""}`}
            {...pressable(() => moveBlock(id, inProgram ? "reserve" : TOP))}
            title={
              inProgram
                ? "Cliquer pour retirer la boucle"
                : "Cliquer pour ajouter la boucle"
            }
          >
            <span className={s.word}>répéter</span>
            <span className={s.oval}>{b.n}</span>
            <span className={s.word}>fois</span>
            <span className={s.loopIcon}>
              {turn ? `${turn}/${b.n}` : <LoopIcon />}
            </span>
          </div>
          <div className={s.loopMouth}>
            <div className={s.loopArm} />
            <div className={s.loopInner}>
              {inProgram ? (
                <>
                  {children.map((cid, i) => renderBlock(cid, id, 40 - i))}
                  {!locked &&
                    ghost(
                      id,
                      children.length ? "ajouter ici" : "blocs à répéter",
                    )}
                </>
              ) : (
                <div className={s.loopEmpty} />
              )}
            </div>
          </div>
          <div className={s.loopFoot} />
        </div>
      );
    }

    return (
      <div
        key={id}
        className={[
          s.block,
          inProgram && activeId === id ? s.blockActive : "",
          dragOver === id ? s.dropBefore : "",
        ].join(" ")}
        style={style}
        {...dragProps(id, container)}
        {...pressable(() => moveBlock(id, inProgram ? "reserve" : selected))}
        title={`Avancer vers le ${WORD[b.dir]} de ${b.n} case${b.n > 1 ? "s" : ""}`}
      >
        <span className={s.arrowIcon}>
          <Arrow dir={b.dir} size={18} />
        </span>
        <span className={s.word}>{WORD[b.dir]}</span>
        <span className={s.oval}>{b.n}</span>
      </div>
    );
  };

  const hintButton = (
    <button
      type="button"
      className={s.hint}
      onClick={giveHint}
      disabled={hintsLeft <= 0 || locked}
    >
      <span className={s.hintQ}>?</span>
      INDICE{" "}
      <small>
        {hintsLeft} restant{hintsLeft > 1 ? "s" : ""}
      </small>
    </button>
  );

  return (
    <>
      {hintSlot && createPortal(hintButton, hintSlot)}

      <main className={s.frame}>
        <span className={s.frameTitle}>
          Étape {index + 1} · {size}×{size}
        </span>

        {/* palette */}
        <section
          className={s.palette}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, "reserve")}
        >
          {reserve.map((id, i) => renderBlock(id, "reserve", 60 - i))}
          {reserve.length === 0 && (
            <p className={s.empty}>Tous les blocs sont posés</p>
          )}
        </section>

        {/* espace de programmation */}
        <section
          className={`${s.workspace} ${dragOver === "__end" ? s.workspaceHover : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver("__end");
          }}
          onDragLeave={() => setDragOver((d) => (d === "__end" ? null : d))}
          onDrop={(e) => onDrop(e, TOP)}
        >
          <div className={s.stack}>
            <div className={s.hat} style={{ zIndex: 70 }}>
              <span className={s.word}>quand</span> <Flag />{" "}
              <span className={s.word}>est cliqué</span>
            </div>
            {program.map((id, i) => renderBlock(id, TOP, 60 - i))}
            {!locked &&
              ghost(TOP, program.length ? "ajouter ici" : "glisse un bloc ici")}
          </div>
          <p
            className={`${s.status} ${status === "crash" || status === "miss" ? s.statusBad : ""} ${
              status === "win" ? s.statusGood : ""
            }`}
          >
            {message[status]}
          </p>
        </section>

        {/* grille */}
        <section className={s.side}>
          <div
            className={s.board}
            style={{ "--n": size } as React.CSSProperties}
          >
            {level.grid.flatMap((row, r) =>
              row.split("").map((ch, c) => {
                const key = `${r},${c}`;
                const here = pos[0] === r && pos[1] === c;
                return (
                  <div
                    key={key}
                    className={`${s.cell} ${ch === "#" ? s.wall : ""}`}
                  >
                    {trail.includes(key) && !here && <span className={s.dot} />}
                    {ch === "T" && !here && (
                      <div className={s.target}>
                        <span>{level.label}</span>
                        <small>{level.name}</small>
                      </div>
                    )}
                    {here && (
                      <div
                        className={`${s.robot} ${status === "crash" ? s.shake : ""} ${
                          status === "win" ? s.robotWin : ""
                        }`}
                      >
                        {status === "win" ? (
                          <b>{level.label}</b>
                        ) : (
                          <Arrow dir={dir} size={20} />
                        )}
                      </div>
                    )}
                  </div>
                );
              }),
            )}
          </div>

          <div className={s.controls}>
            {status === "win" ? (
              <button
                type="button"
                className={s.next}
                onClick={() => onNext({ program, bodies })}
              >
                {index + 1 < LEVELS.length ? "Étape suivante" : "Terminer"} →
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={s.round}
                  onClick={resetRobot}
                  disabled={status === "idle"}
                  aria-label="Replacer le robot"
                >
                  <ResetIcon />
                </button>
                <button
                  type="button"
                  className={s.play}
                  onClick={run}
                  disabled={!allPlaced || running}
                  aria-label="Exécuter"
                >
                  <PlayIcon />
                </button>
              </>
            )}
          </div>
        </section>
      </main>
    </>
  );
}

function Victory({ onRestart }: { onRestart: () => void }) {
  return (
    <main className={`${s.frame} ${s.victory}`}>
      <h1>Mission accomplie</h1>
      <p>Le robot a récupéré les trois langages.</p>
      <div className={s.collected}>
        {LEVELS.map((l) => (
          <div key={l.name} className={s.target}>
            <span>{l.label}</span>
            <small>{l.name}</small>
          </div>
        ))}
      </div>
      <button type="button" className={s.next} onClick={onRestart}>
        Recommencer
      </button>
    </main>
  );
}
