import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AccountBar } from "@/components/account/AccountBar";
import { Leaderboard } from "@/components/ui/Leaderboard";

/** Background tiles, row by row: [flex grow, gradient]. To be replaced by photos of the places. */
const PLACES = [
  [
    [412, "150deg, #16362a, #345640 72%"],
    [472, "200deg, #1a3e31 31%, #496245"],
    [392, "261deg, #1e4738, #1f4a3a"],
    [632, "-27deg, #143328, #345640 170%"],
  ],
  [
    [296, "13deg, #183b2f 77%, #496245 157%"],
    [472, "66deg, #1c4435 22%, #1f4a3a"],
    [392, "138deg, #133025, #345640 71%"],
    [632, "184deg, #17382c 13%, #496245"],
    [96, "184deg, #17382c, #17382c"],
  ],
  [
    [412, "243deg, #1b4133 69%, #1f4a3a 144%"],
    [472, "-51deg, #1f4a3a, #345640 172%"],
    [392, "0deg, #16362a, #496245 199%"],
    [632, "43deg, #1a3e31 39%, #1f4a3a"],
  ],
] as const;

export default function Home() {
  return (
    <main className="relative isolate flex flex-1 flex-col items-center justify-center gap-9 px-4 py-28">
      <h1 className="sr-only">Escape Game</h1>

      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 flex flex-col gap-2 overflow-hidden p-1"
      >
        {PLACES.map((row) => (
          <div key={row[0][1]} className="flex flex-1 gap-2">
            {row.map(([grow, gradient]) => (
              <div
                key={gradient}
                className="basis-0 rounded-[20px] border border-gold/35"
                style={{
                  flexGrow: grow,
                  backgroundImage: `linear-gradient(${gradient})`,
                }}
              />
            ))}
          </div>
        ))}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%,rgb(12_33_26/0.55),rgb(12_33_26/0.85))]" />
      </div>

      <Suspense>
        <AccountBar />
      </Suspense>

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
    </main>
  );
}
