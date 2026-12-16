"use client";

import { useEffect } from "react";
import { photoUrl } from "@/game/assets";
import { ITEMS } from "@/game/items";
import { useGameStore } from "@/game/store";
import { CloseButton } from "./CloseButton";

/**
 * Close-up of an inventory item that has a photo (the badge…): shown on
 * pickup with its "found" text, and again on a click in the inventory.
 */
export function ItemView() {
  const itemId = useGameStore((s) => s.viewedItem);
  const close = useGameStore((s) => s.closeItem);

  useEffect(() => {
    if (!itemId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [itemId, close]);

  if (!itemId) return null;
  const item = ITEMS[itemId];
  if (!item.photo) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="max-w-[min(720px,100%)] animate-[notebook-open_0.4s_ease-out_both] overflow-hidden rounded-2xl shadow-[0_20px_60px_rgb(0_0_0/0.6)]">
        {/* biome-ignore lint/performance/noImgElement: hashed static photo */}
        <img
          src={photoUrl(item.photo)}
          alt={item.name}
          className="block max-h-[60vh] max-w-full"
        />
      </div>
      <div className="panel flex w-full max-w-[720px] flex-col gap-2 px-7 py-5">
        <p className="font-display text-2xl font-semibold">{item.name}</p>
        {item.found && <p className="text-[17px] leading-snug">{item.found}</p>}
      </div>
      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
