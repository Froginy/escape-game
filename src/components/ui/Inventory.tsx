"use client";

import Image from "next/image";
import { ITEMS } from "@/game/items";
import { useGameStore } from "@/game/store";

const SLOTS = 5;

export function Inventory() {
  const inventory = useGameStore((s) => s.inventory);
  const openItem = useGameStore((s) => s.openItem);
  const slots = Array.from({ length: Math.max(SLOTS, inventory.length) });

  return (
    <section
      aria-label="Inventaire"
      className="panel-glass fixed bottom-12 left-1/2 z-30 flex -translate-x-1/2 flex-col gap-2.5 p-3.5 sm:bottom-6"
    >
      <p
        aria-hidden="true"
        className="font-display text-[13px] leading-none font-bold tracking-[0.15em] text-cream"
      >
        INVENTAIRE
      </p>
      <ul className="flex gap-2">
        {slots.map((_, index) => {
          const itemId = inventory[index];
          const item = itemId ? ITEMS[itemId] : null;
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed slot positions
              key={index}
              title={item?.name}
              className={`flex size-[52px] items-center justify-center rounded-lg bg-night/60 ${
                item ? "border-2 border-gold" : "border border-gold/35"
              }`}
            >
              {item?.photo ? (
                <button
                  type="button"
                  onClick={() => openItem(itemId)}
                  aria-label={`Regarder : ${item.name}`}
                  className="flex size-full cursor-pointer items-center justify-center rounded-lg hover:bg-gold/15"
                >
                  <Image src={item.icon} alt="" width={30} height={30} />
                </button>
              ) : (
                item && (
                  <Image
                    src={item.icon}
                    alt={item.name}
                    width={30}
                    height={30}
                  />
                )
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
