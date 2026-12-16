import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AccountBar } from "@/components/account/AccountBar";
import { GameLogo } from "@/components/ui/GameLogo";
import { Leaderboard } from "@/components/ui/Leaderboard";
import { panoUrl } from "@/game/assets";

/**
 * Title background: the amphitheatre (first scene of the game), turning
 * slowly on itself. Sliding an equirectangular photo sideways is a rotation
 * around the vertical axis: two copies side by side, moved by one width, loop
 * seamlessly, in CSS only (no three.js on this page). The light "mobile"
 * version is enough under the dark veil.
 */
const BACKGROUND = panoUrl("rdc-amphi-tableau", "mobile");

export default function Home() {
  return (
    <main className="relative isolate flex flex-1 flex-col items-center justify-center gap-9 px-4 py-28">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 animate-[title-fade_1.6s_ease-out_both] overflow-hidden"
      >
        <div className="absolute top-1/2 left-0 flex h-[165vh] w-max -translate-y-1/2 animate-[pano-turn_150s_linear_infinite] motion-reduce:animate-none">
          {/* biome-ignore lint/performance/noImgElement: panorama served as is */}
          <img src={BACKGROUND} alt="" className="h-full w-auto max-w-none" />
          {/* biome-ignore lint/performance/noImgElement: second copy, for the loop */}
          <img src={BACKGROUND} alt="" className="h-full w-auto max-w-none" />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%,rgb(12_33_26/0.6),rgb(12_33_26/0.88))]" />
      </div>

      <Suspense>
        <AccountBar />
      </Suspense>

      <h1>
        <GameLogo size={240} priority className="animate-pop-in" />
      </h1>

      {/* Without an account, /play sends to the sign-in page (src/proxy.ts). */}
      <Link
        href="/play"
        aria-label="Jouer"
        className="animate-pop-in flex size-[140px] shrink-0 items-center justify-center rounded-full bg-gold shadow-[0_0_36px_rgb(207_174_104/0.6)] transition-shadow hover:shadow-[0_0_64px_rgb(207_174_104/0.9)]"
      >
        <span className="animate-glow flex size-full items-center justify-center rounded-full">
          <Image src="/ui/play.svg" alt="" width={60} height={60} />
        </span>
      </Link>
      <Image
        src="/ui/ornament.svg"
        alt=""
        width={316}
        height={8}
        className="animate-rise-in [animation-delay:200ms]"
      />
      <Leaderboard delayMs={300} />
      <Link
        href="/mentions-legales"
        className="absolute bottom-4 text-[14px] text-cream/70 underline underline-offset-2 hover:text-gold"
      >
        Mentions légales
      </Link>
    </main>
  );
}
