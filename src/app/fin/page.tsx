import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Leaderboard } from "@/components/ui/Leaderboard";
import { Timer } from "@/components/ui/Timer";

export const metadata: Metadata = {
  title: "Fin · Escape Game",
};

export default function EndPage() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center gap-6 bg-greenhouse px-8 py-24 sm:px-24">
      <div className="pointer-events-none absolute inset-3 rounded-[20px] border-2 border-gold sm:inset-12" />
      <div className="pointer-events-none absolute inset-5 rounded-[20px] border border-gold/40 sm:inset-16" />

      <h1 className="sr-only">Vous êtes sortis !</h1>
      <div className="flex size-[180px] shrink-0 items-center justify-center rounded-full border-2 border-gold bg-panel/70 shadow-[0_0_80px_rgb(207_174_104/0.45)]">
        <Image src="/ui/unlock.svg" alt="" width={90} height={90} />
      </div>
      <div aria-hidden="true" className="flex items-center gap-3.5">
        <div className="h-px w-24 bg-gold/60 sm:w-[140px]" />
        <div className="h-[7px] w-3.5 bg-gold [clip-path:polygon(0_0,100%_0,50%_100%)]" />
        <div className="h-px w-24 bg-gold/60 sm:w-[140px]" />
      </div>
      {/* shortcut: mockup time, pass the real one once the game has an ending */}
      <Timer time="42:17" />
      <Leaderboard />
      <Link
        href="/"
        aria-label="Retour à l'accueil"
        className="relative flex size-[72px] shrink-0 items-center justify-center rounded-full border-2 border-gold bg-panel hover:bg-moss"
      >
        <Image src="/ui/home.svg" alt="" width={30} height={30} />
      </Link>
      <p className="text-center font-display text-lg font-semibold text-cream/80 sm:text-[22px]">
        Toutes les images de ce jeu sont nos propres créations · © 2026 Tous
        droits réservés
      </p>
    </main>
  );
}
