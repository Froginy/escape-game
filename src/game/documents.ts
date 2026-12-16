import type { DocumentId } from "./types";

/** A paper of the game, read in close-up (DocumentView). */
export type DocumentConfig = {
  title: string;
  /** Where it lies, in the words of the notebook */
  place: string;
  /** Photo id (scripts/optimize-photos) */
  photo: string;
  note?: string;
};

export const DOCUMENTS: Record<DocumentId, DocumentConfig> = {
  "sondage-cafe": {
    title: "Le sondage des boissons",
    place: "Salle de pause, à côté du scanner",
    photo: "sondage-cafe",
    note: "Chacun y a noté sa boisson préférée. Pratique pour faire plaisir à un collègue…",
  },
};
