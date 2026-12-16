"use client";

import Image from "next/image";
import { ITEMS } from "@/game/items";
import { useGameStore } from "@/game/store";

/** Notebook, test paper, studio badge, office keys, exit badge: all fit. */
const SLOTS = 6;

export function Inventory() {
  const inventory = useGameStore((s) => s.inventory);
  const openItem = useGameStore((s) => s.openItem);
  const openNotebook = useGameStore((s) => s.openNotebook);
  const showMessage = useGameStore((s) => s.showMessage);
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
      <ul className="flex gap-2" data-inventory-slots>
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
              {item && (
                // The notebook opens, an item with a photo shows it, any
                // other says what it is.
                <button
                  type="button"
                  onClick={() =>
                    itemId === "carnet"
                      ? openNotebook()
                      : item.photo
                        ? openItem(itemId)
                        : showMessage(item.found ?? item.name)
                  }
                  aria-label={
                    itemId === "carnet"
                      ? `Ouvrir : ${item.name}`
                      : `Regarder : ${item.name}`
                  }
                  className="flex size-full cursor-pointer items-center justify-center rounded-lg hover:bg-gold/15"
                >
                  <Image src={item.icon} alt="" width={30} height={30} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
