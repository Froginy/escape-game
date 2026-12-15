import type { ClueId } from "./types";

/**
 * Public side of the clues: where they are and what the notebook says about
 * them. Their digits come from the server (src/server/clues.ts), never here.
 */
export type ClueConfig = {
  /** Short name in the notebook */
  title: string;
  /** Where it was found */
  place: string;
  /** Close-up photo (key of assets-manifest.json `photos`) */
  photo?: string;
  /** Line written in the notebook, and under the close-up */
  note: string;
};

export const CLUES: Record<ClueId, ClueConfig> = {
  batteries: {
    title: "« 3 batteries »",
    place: "Salle 105, tableau blanc",
    photo: "indice-batteries",
    note: "Souligné trois fois. Quelqu'un tenait à ce que ce chiffre ne soit pas oublié.",
  },
  robot: {
    title: "Mission Robot",
    place: "Salle 102, ordinateur",
    note: "Le chiffre donné par BlocBot une fois les trois langages récupérés.",
  },
  ouverture: {
    title: "La bonne ouverture",
    place: "Studio, appareil photo",
    photo: "appareil-arriere",
    note: "À la bonne ouverture, la photo du plot est enfin nette.",
  },
  interro: {
    title: "La copie d'interro",
    place: "Salle 003, puis le scanner de la salle de pause",
    photo: "copie-interro",
    note: "La note de Liamovitch, révélée par le scanner. Pas son meilleur jour.",
  },
};

/** Number of digits of the final code. */
export const CODE_LENGTH = 6;
