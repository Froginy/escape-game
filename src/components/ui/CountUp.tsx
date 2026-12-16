"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/game/time";

type Props = {
  to: number;
  /** "duration": `to` in ms, shown as 07:42; "int": a plain number */
  format: "duration" | "int";
  durationMs?: number;
  delayMs?: number;
};

const show = (value: number, format: Props["format"]) =>
  format === "duration" ? formatDuration(value) : String(Math.round(value));

/**
 * Counts from 0 to `to` once mounted (ease-out). The server renders the final
 * value: without JS or with reduced motion, that is what stays.
 */
export function CountUp({ to, format, durationMs = 1600, delayMs = 0 }: Props) {
  const [value, setValue] = useState(to);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now() + delayMs;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / durationMs));
      setValue(to * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setValue(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, durationMs, delayMs]);

  return <span className="tabular-nums">{show(value, format)}</span>;
}
