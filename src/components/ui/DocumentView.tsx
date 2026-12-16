"use client";

import { useEffect } from "react";
import { photoUrl } from "@/game/assets";
import { DOCUMENTS } from "@/game/documents";
import { useGameStore } from "@/game/store";
import { CloseButton } from "./CloseButton";

/**
 * Close-up of a paper of the game (the drinks survey…): read, not taken,
 * nothing to note. Same look as a clue's close-up.
 */
export function DocumentView() {
  const documentId = useGameStore((s) => s.document);
  const close = useGameStore((s) => s.closeDocument);

  useEffect(() => {
    if (!documentId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [documentId, close]);

  if (!documentId) return null;
  const doc = DOCUMENTS[documentId];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="max-w-[min(1100px,100%)] overflow-hidden rounded-xl border-2 border-gold/60 shadow-[0_20px_60px_rgb(0_0_0/0.6)]">
        {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
        <img
          src={photoUrl(doc.photo)}
          alt={doc.title}
          className="block max-h-[70vh] max-w-full animate-[notebook-open_0.4s_ease-out_both]"
        />
      </div>
      <div className="panel flex w-full max-w-[780px] flex-col gap-2 px-7 py-5">
        <p className="text-[12px] tracking-[0.15em] text-sage uppercase">
          {doc.place}
        </p>
        <p className="font-display text-2xl font-semibold">{doc.title}</p>
        {doc.note && <p className="text-[17px] leading-snug">{doc.note}</p>}
      </div>
      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
