import type { ItemId } from "./types";

export type ItemConfig = {
  name: string;
  icon: string;
  /** Message on pickup (default: "Vous avez trouvé : <name>") */
  found?: string;
  /** Photo id: shown on pickup and on a click in the inventory (ItemView). */
  photo?: string;
};

export const ITEMS: Record<ItemId, ItemConfig> = {
  cle: { name: "Petite clé dorée", icon: "/ui/key.svg" },
  carnet: {
    name: "Carnet de route",
    icon: "/ui/notebook.svg",
    // No "found" message: picking it up opens NotebookGuide.
  },
  "copie-interro": {
    name: "Copie d'interro",
    icon: "/ui/paper.svg",
    found:
      "Une copie d'interro. Pas de note visible à l'œil nu… Une machine saurait peut-être la lire.",
  },
  badge: {
    name: "Badge de F. Atmania",
    icon: "/ui/badge.svg",
    photo: "badge",
    found:
      "Le badge de F. Atmania ! Avec ça, la porte côté Crous devrait enfin s'ouvrir.",
  },
};
