"use client";

import { ITEMS } from "@/game/items";
import { useGameStore } from "@/game/store";

const SLOTS = 6;

export function Inventory() {
  const inventory = useGameStore((s) => s.inventory);
  const slots = Array.from({ length: Math.max(SLOTS, inventory.length) });

  return (
    <ul
      aria-label="Inventaire"
      className="pointer-events-auto fixed right-4 top-1/2 z-30 flex -translate-y-1/2 flex-col gap-2 rounded-xl bg-black/60 p-2 backdrop-blur"
    >
      {slots.map((_, index) => {
        const itemId = inventory[index];
        const item = itemId ? ITEMS[itemId] : null;
        return (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed slot positions
            key={index}
            title={item?.name}
            className="flex size-12 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-2xl"
          >
            {item && (
              <span role="img" aria-label={item.name}>
                {item.icon}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
