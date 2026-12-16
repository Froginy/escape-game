import type { ItemId } from "./types";

export type ItemConfig = {
  name: string;
  icon: string;
  /** Message on pickup (default: "Vous avez trouvé : <name>") */
  found?: string;
  /** Photo id: shown on pickup and on a click in the inventory (ItemView). */
  photo?: string;
};

/** Items that fly from where they lay to the inventory (ItemFlight). */
export const FLYING_ITEMS: ReadonlySet<ItemId> = new Set<ItemId>([
  "badge-studio",
  "cles-bureau",
]);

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
  "badge-studio": {
    name: "Badge du studio",
    icon: "/ui/badge.svg",
    found:
      "Un badge « Accès studio », oublié sur le lavabo. La porte du studio ne devrait plus résister.",
  },
  "cles-bureau": {
    name: "Clés du bureau",
    icon: "/ui/keys.svg",
    found:
      "Les clés du bureau de Fatima, au fond du gobelet ! Elles sentent un peu la noisette.",
  },
  badge: {
    name: "Badge de F. Armenia",
    icon: "/ui/badge.svg",
    photo: "badge",
    found:
      "Le badge de F. Armenia ! Avec ça, la porte côté Crous devrait enfin s'ouvrir.",
  },
};
