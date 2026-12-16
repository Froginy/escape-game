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
  /** Without a photo: an icon as thumbnail ("blocbot" = the Mac's robot app) */
  icon?: "blocbot";
  /** Line written in the notebook, and under the close-up */
  note: string;
  /**
   * Where the digit is on the close-up photo (fractions of its width and
   * height): it is noted only once clicked there. Without it, opening the
   * clue is enough. The digit itself always comes from the server.
   */
  spot?: { x: number; y: number; w: number; h: number };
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
    icon: "blocbot",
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
  trioux: {
    title: "Le post de M. Trioux",
    place: "Salle 002F, projeté au tableau",
    photo: "post-trioux",
    note: "Une offre de stage en com'. La durée, surtout, saute aux yeux.",
    // The big « 8 » (weeks)
    spot: { x: 0.31, y: 0.34, w: 0.07, h: 0.12 },
  },
  affiche: {
    title: "L'affiche du BDE",
    place: "Couloir multimédia, près du panneau d'affichage",
    photo: "affiche-bde",
    note: "La soirée de Noël du BDE. Retenir la date.",
    // The big « 7 » of the date (not « 21H »)
    spot: { x: 0.07, y: 0.12, w: 0.23, h: 0.24 },
  },
};

/** Number of digits of the final code. */
export const CODE_LENGTH = 6;
