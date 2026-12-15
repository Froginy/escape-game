import type { ItemId } from "./types";

export type ItemConfig = {
  name: string;
  icon: string;
  /** Message on pickup (default: "Vous avez trouvé : <name>") */
  found?: string;
};

export const ITEMS: Record<ItemId, ItemConfig> = {
  cle: { name: "Petite clé dorée", icon: "/ui/key.svg" },
  carnet: {
    name: "Carnet de route",
    icon: "/ui/notebook.svg",
    found:
      "Un carnet de route, vierge. Chaque indice trouvé s'y notera : ouvrez-le avec le bouton Indice.",
  },
  "copie-interro": {
    name: "Copie d'interro",
    icon: "/ui/paper.svg",
    found:
      "Une copie d'interro. Pas de note visible à l'œil nu… Une machine saurait peut-être la lire.",
  },
};
