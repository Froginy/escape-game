import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 bg-[radial-gradient(ellipse_at_center,#27272a_0%,#09090b_70%)] px-6 text-center text-white">
      <div className="space-y-3">
        <p className="text-sm uppercase tracking-[0.4em] text-amber-400/80">
          Démo technique
        </p>
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
          Escape Game
        </h1>
        <p className="mx-auto max-w-md text-white/60">
          Observez, fouillez, manipulez. Chaque objet cache peut-être un secret.
        </p>
      </div>
      <Link
        href="/play"
        className="rounded-full bg-amber-500 px-8 py-3 font-semibold text-black transition-colors hover:bg-amber-400"
      >
        Jouer
      </Link>
    </main>
  );
}
