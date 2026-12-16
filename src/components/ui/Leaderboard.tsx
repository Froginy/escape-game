import Image from "next/image";
import { formatDuration } from "@/game/time";
import { getLeaderboard } from "@/server/runs";
import { CountUp } from "./CountUp";

/** Delay before the first row appears, then between rows (ms). */
const ROWS_DELAY = 250;
const ROW_STEP = 90;

/**
 * Best time of each team (top 10), from the database. Server component: the
 * data is cached and refreshed when a team gets out.
 */
export async function Leaderboard({
  highlight,
  delayMs = 0,
}: {
  /** Player whose row is marked "vous" (end screen) */
  highlight?: string;
  delayMs?: number;
}) {
  const { rows, players, escaped } = await getLeaderboard();

  return (
    <section
      aria-label="Classement"
      style={{ animationDelay: `${delayMs}ms` }}
      className="panel animate-rise-in relative flex w-full max-w-[560px] flex-col items-center gap-4 px-4 py-7 sm:px-8"
    >
      <Image src="/ui/trophy.svg" alt="" width={44} height={44} />
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-xl text-cream/80">
          Personne n'est encore sorti… Serez-vous les premiers ?
        </p>
      ) : (
        <ol className="w-full font-display font-semibold">
          {rows.map((row, index) => {
            const podium = index < 3;
            const mine = row.userId === highlight;
            return (
              <li
                key={row.userId}
                style={{
                  animationDelay: `${delayMs + ROWS_DELAY + index * ROW_STEP}ms`,
                }}
                className={`animate-rise-in flex items-center gap-4 border-gold/20 px-4 not-last:border-b ${
                  podium ? "h-[60px] text-[26px]" : "h-[52px] text-[22px]"
                } ${index === 0 ? "rounded-lg bg-gold/20" : ""} ${
                  mine ? "rounded-lg outline-2 outline-gold" : ""
                }`}
              >
                <span
                  className={`w-10 shrink-0 tabular-nums ${podium ? "text-gold" : "text-gold/70"}`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate ${podium ? "" : "text-cream/80"}`}
                >
                  {row.name}
                  {mine && (
                    <span className="ml-2 align-middle font-sans text-sm font-normal text-gold">
                      (vous)
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 tabular-nums ${podium ? "" : "text-cream/80"}`}
                >
                  {formatDuration(row.ms)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {players > 0 && (
        <p className="text-center text-cream/70">
          <CountUp to={players} format="int" delayMs={delayMs + 300} />{" "}
          {players > 1 ? "équipes ont tenté" : "équipe a tenté"} l'évasion ·{" "}
          <CountUp to={escaped} format="int" delayMs={delayMs + 300} />{" "}
          {escaped > 1 ? "sont sorties" : "est sortie"}
        </p>
      )}
    </section>
  );
}
