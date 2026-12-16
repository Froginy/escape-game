import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { CountUp } from "@/components/ui/CountUp";
import { GameLogo } from "@/components/ui/GameLogo";
import { Leaderboard } from "@/components/ui/Leaderboard";
import { Timer } from "@/components/ui/Timer";
import { formatDuration } from "@/game/time";
import { currentPlayer } from "@/server/auth";
import { hasProof } from "@/server/proof";
import { getPlayerResult } from "@/server/runs";

export const metadata: Metadata = {
  title: "Fin · LAOBIE",
};

/**
 * Only shown to players the server let out (proof "sortie", set by the badge
 * reader of the exit): typing /fin sends back to the title screen.
 */
async function EndGate({ children }: { children: ReactNode }) {
  if (!(await hasProof("sortie"))) redirect("/");
  return children;
}

export default function EndPage() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center gap-6 bg-greenhouse px-8 py-24 sm:px-24">
      <div className="pointer-events-none absolute inset-3 rounded-[20px] border-2 border-gold sm:inset-12" />
      <div className="pointer-events-none absolute inset-5 rounded-[20px] border border-gold/40 sm:inset-16" />
      <Suspense>
        <EndGate>
          <EndContent />
        </EndGate>
      </Suspense>
    </main>
  );
}

async function EndContent() {
  const player = await currentPlayer();
  const result = player && (await getPlayerResult(player.id));
  if (!player || !result) redirect("/");
  const record = result.lastMs <= result.bestMs;

  return (
    <>
      <div className="animate-pop-in flex size-[180px] shrink-0 items-center justify-center rounded-full border-2 border-gold bg-panel/70 shadow-[0_0_80px_rgb(207_174_104/0.45)]">
        <span className="animate-glow flex size-full items-center justify-center rounded-full">
          <Image
            src="/ui/unlock.svg"
            alt=""
            width={90}
            height={90}
            className="animate-unlock"
          />
        </span>
      </div>
      <h1 className="animate-rise-in text-center font-display text-4xl font-bold text-gold [animation-delay:300ms] sm:text-5xl">
        {player.name}, vous êtes sortis !
      </h1>
      <div
        aria-hidden="true"
        className="animate-rise-in flex items-center gap-3.5 [animation-delay:400ms]"
      >
        <div className="h-px w-24 bg-gold/60 sm:w-[140px]" />
        <div className="h-[7px] w-3.5 bg-gold [clip-path:polygon(0_0,100%_0,50%_100%)]" />
        <div className="h-px w-24 bg-gold/60 sm:w-[140px]" />
      </div>
      <div className="animate-rise-in [animation-delay:500ms]">
        <Timer
          time={
            <CountUp
              to={result.lastMs}
              format="duration"
              durationMs={2200}
              delayMs={700}
            />
          }
        />
      </div>
      <p className="animate-rise-in text-center text-xl text-cream/90 [animation-delay:2600ms] sm:text-2xl">
        {record ? (
          <>
            Classés <strong className="text-gold">n° {result.rank}</strong> sur{" "}
            {result.escaped}{" "}
            {result.escaped > 1 ? "équipes sorties" : "équipe sortie"}
          </>
        ) : (
          <>
            Votre record reste {formatDuration(result.bestMs)} : n°{" "}
            {result.rank} sur {result.escaped}
          </>
        )}
      </p>
      <Leaderboard highlight={player.id} delayMs={2800} />
      <div className="animate-rise-in flex items-center gap-5 [animation-delay:3200ms]">
        <Link
          href="/"
          aria-label="Retour à l'accueil"
          className="relative flex size-[72px] shrink-0 items-center justify-center rounded-full border-2 border-gold bg-panel hover:bg-moss"
        >
          <Image src="/ui/home.svg" alt="" width={30} height={30} />
        </Link>
        <Link
          href="/play"
          className="rounded-2xl bg-gold px-7 py-4 font-display text-xl font-bold tracking-[0.08em] text-night hover:bg-cream"
        >
          REJOUER
        </Link>
      </div>
      <GameLogo
        size={96}
        className="animate-rise-in [animation-delay:3400ms]"
      />
      <Credits />
      <p className="max-w-3xl text-center font-display text-lg font-semibold text-cream/80 sm:text-[20px]">
        © 2026 L'équipe LAOBIE · Photos et vidéo réalisées par l'équipe à l'IUT
        de Lens · Les affiches et logos visibles appartiennent à leurs auteurs
      </p>
      <Link
        href="/mentions-legales"
        className="text-[15px] text-cream/70 underline underline-offset-2 hover:text-gold"
      >
        Mentions légales
      </Link>
    </>
  );
}

/** Who made the game, under the logo. */
const CREDITS: { role: string; names: string[] }[] = [
  {
    role: "Prise de vue",
    names: ["Alexis Carpentier", "Marion Bacquet", "Mathéo Cadart"],
  },
  { role: "Développement", names: ["Laly Poteau", "Liam Blancquart"] },
];

function Credits() {
  return (
    <section
      aria-label="Crédits"
      className="animate-rise-in flex flex-wrap justify-center gap-x-14 gap-y-5 text-center [animation-delay:3500ms]"
    >
      {CREDITS.map(({ role, names }) => (
        <div key={role} className="flex flex-col gap-1.5">
          <h2 className="font-display text-[13px] font-bold tracking-[0.18em] text-gold uppercase">
            {role}
          </h2>
          <ul className="flex flex-col gap-0.5 text-[17px] text-cream">
            {names.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
