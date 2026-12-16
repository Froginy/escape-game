"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useState } from "react";
import { MAX_HINTS } from "@/game/hints";
import { useGameStore } from "@/game/store";
import { CloseButton } from "./CloseButton";

/** Six empty boxes, like the first page of the notebook. */
function DigitsIllustration() {
  return (
    <div className="flex gap-2 rounded-lg bg-[#f4ecd8] px-5 py-4">
      {Array.from({ length: 6 }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed boxes
          key={i}
          className="flex size-11 items-center justify-center rounded-md border-2 border-[#24324a]/30 bg-white/40 font-display text-2xl font-bold text-[#24324a]/40"
        >
          ?
        </span>
      ))}
    </div>
  );
}

/** An object of the photo with its gold outline, lighting up now and then. */
function OutlineIllustration() {
  return (
    <div className="relative flex h-28 w-64 items-end justify-center overflow-hidden rounded-lg bg-[linear-gradient(#cfc4ad,#b3a688_62%,#8f8266_62%)]">
      <div className="mb-6 h-10 w-24 animate-[guide-outline_3s_ease-in-out_infinite] rounded-md motion-reduce:animate-none motion-reduce:shadow-[0_0_0_3px_#cfae68] bg-[#2b2d31]" />
    </div>
  );
}

/** A close-up: the cursor clicks the digit, which gets circled. */
function DigitClickIllustration() {
  return (
    <div className="relative h-32 w-64 rounded-lg bg-white px-5 py-4 text-left text-[#1d1d1d]">
      <span className="absolute top-2 right-2 rounded bg-[#24324a]/10 px-1.5 text-[11px] tracking-[0.1em] text-[#24324a]/70 uppercase">
        Exemple
      </span>
      <span className="block h-2 w-40 rounded bg-[#1d1d1d]/15" />
      <span className="mt-2 block h-2 w-32 rounded bg-[#1d1d1d]/15" />
      <span className="mt-3 flex items-center gap-2">
        <span className="h-2 w-16 rounded bg-[#1d1d1d]/15" />
        <span className="relative font-display text-4xl leading-none font-bold">
          9
          <span
            className="absolute -inset-x-2.5 -inset-y-1 animate-[guide-ring_3.2s_ease-out_infinite] rounded-full motion-reduce:animate-none border-[3px] border-gold shadow-[0_0_14px_rgb(207_174_104/0.8)]"
            aria-hidden
          />
        </span>
        <span className="h-2 w-14 rounded bg-[#1d1d1d]/15" />
      </span>
      <span className="mt-3 block h-2 w-36 rounded bg-[#1d1d1d]/15" />
      {/* Cursor */}
      <svg
        viewBox="0 0 16 22"
        className="absolute top-[58px] left-[118px] w-4 animate-[guide-cursor_3.2s_ease-in-out_infinite] drop-shadow motion-reduce:animate-none"
        aria-hidden="true"
      >
        <path
          d="M1 1v17l4.5-4.2 3 6.7 3-1.4-3-6.5H15z"
          fill="#fff"
          stroke="#111"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** The inventory, the notebook in it, clicked. */
function InventoryIllustration() {
  return (
    <div className="panel-glass relative flex flex-col gap-2.5 p-3.5">
      <p className="font-display text-[13px] leading-none font-bold tracking-[0.15em] text-cream">
        INVENTAIRE
      </p>
      <div className="flex gap-2">
        <span className="flex size-[52px] animate-[guide-outline_3s_ease-in-out_infinite] items-center justify-center rounded-lg border-2 border-gold bg-night/60 motion-reduce:animate-none">
          <Image src="/ui/notebook.svg" alt="" width={30} height={30} />
        </span>
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className="size-[52px] rounded-lg border border-gold/35 bg-night/60"
          />
        ))}
      </div>
      <svg
        viewBox="0 0 16 22"
        className="absolute top-[52px] left-[44px] w-4 drop-shadow"
        aria-hidden="true"
      >
        <path
          d="M1 1v17l4.5-4.2 3 6.7 3-1.4-3-6.5H15z"
          fill="#fff"
          stroke="#111"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** The hint button of the HUD, as it looks. */
function HintButtonIllustration() {
  return (
    <span className="flex items-center gap-3.5 rounded-[20px] bg-gold px-6 py-3.5 font-display font-bold text-night">
      <span className="flex size-9 items-center justify-center rounded-full border-2 border-night text-xl">
        ?
      </span>
      <span className="text-[22px] tracking-[0.1em]">INDICE</span>
      <span className="ml-1 flex size-7 items-center justify-center rounded-full border-2 border-gold bg-night font-sans text-[14px] text-gold">
        {MAX_HINTS}
      </span>
    </span>
  );
}

const STEPS: { title: string; text: ReactNode; illustration: ReactNode }[] = [
  {
    title: "Un carnet de route",
    text: (
      <>
        Six chiffres ouvrent le coffre de l'IUT. Chaque indice caché dans les
        salles en donne un, et ce carnet les garde pour vous.
      </>
    ),
    illustration: <DigitsIllustration />,
  },
  {
    title: "Ce qui brille se touche",
    text: (
      <>
        Les objets avec lesquels on peut faire quelque chose sont soulignés d'un{" "}
        <strong className="text-gold">liseré doré</strong>, qui s'allume de
        temps en temps. Les affiches et les écrans à regarder de près se
        cliquent aussi.
      </>
    ),
    illustration: <OutlineIllustration />,
  },
  {
    title: "Cliquez sur le chiffre",
    text: (
      <>
        Dans un gros plan, un chiffre n'est noté que si vous l'avez repéré :{" "}
        <strong className="text-gold">cliquez dessus</strong> pour l'inscrire au
        carnet. Un clic à côté ne compte pas.
      </>
    ),
    illustration: <DigitClickIllustration />,
  },
  {
    title: "L'inventaire",
    text: (
      <>
        Ce que vous ramassez s'y range, et{" "}
        <strong className="text-gold">se clique</strong> : le carnet s'ouvre,
        les autres objets se regardent. Les chiffres s'y notent dans l'ordre où
        vous les trouvez ; le bon ordre, lui, reste à découvrir.
      </>
    ),
    illustration: <InventoryIllustration />,
  },
  {
    title: "Le bouton Indice",
    text: (
      <>
        Bloqué ? Il vous souffle quoi faire ensuite. Vous n'avez droit qu'à{" "}
        <strong className="text-gold">{MAX_HINTS} indices</strong> pour toute la
        partie : gardez-les pour les vrais moments de doute.
      </>
    ),
    illustration: <HintButtonIllustration />,
  },
];

/**
 * How the notebook works, shown when it is picked up (and from the notebook):
 * a few pages, previous / next.
 */
export function NotebookGuide() {
  const open = useGameStore((s) => s.guideOpen);
  const close = useGameStore((s) => s.closeGuide);
  const [step, setStep] = useState(0);

  if (!open && step !== 0) setStep(0);
  const last = step === STEPS.length - 1;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight")
        setStep((s) => Math.min(s + 1, STEPS.length - 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;
  const { title, text, illustration } = STEPS[step];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Comment marche le carnet"
      className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-[2px]"
    >
      <div className="panel relative flex w-full max-w-[560px] animate-rise-in flex-col items-center gap-5 px-8 py-8 text-center">
        <p className="text-[12px] tracking-[0.15em] text-sage uppercase">
          Carnet de route · {step + 1}/{STEPS.length}
        </p>
        {/* key: replays the entrance at each page */}
        <div
          key={step}
          className="flex animate-rise-in flex-col items-center gap-5"
        >
          <div className="flex h-32 items-center">{illustration}</div>
          <h2 className="font-display text-3xl font-semibold">{title}</h2>
          <p className="max-w-[440px] text-[17px] leading-snug">{text}</p>
        </div>

        <div className="mt-1 flex gap-2" aria-hidden>
          {STEPS.map(({ title: t }, i) => (
            <span
              key={t}
              className={`size-2 rounded-full ${i === step ? "bg-gold" : "bg-sage/40"}`}
            />
          ))}
        </div>

        <div className="flex w-full justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className={`cursor-pointer rounded-xl px-5 py-2.5 font-display text-lg font-semibold text-sage hover:text-cream ${
              step === 0 ? "invisible" : ""
            }`}
          >
            ← Précédent
          </button>
          <button
            type="button"
            onClick={() => (last ? close() : setStep(step + 1))}
            className="cursor-pointer rounded-xl bg-gold px-6 py-2.5 font-display text-lg font-bold text-night hover:bg-cream"
          >
            {last ? "C'est parti" : "Suivant →"}
          </button>
        </div>

        <CloseButton onClick={close} className="absolute -top-3 -right-3" />
      </div>
    </div>
  );
}
