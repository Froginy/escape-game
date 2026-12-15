export type Dir = "U" | "D" | "L" | "R";

/** Bloc « avancer » (dir + nombre de cases) ou bloc « répéter » (n = nombre de tours). */
export type Block =
  | { id: string; type: "move"; dir: Dir; n: number }
  | { id: string; type: "repeat"; n: number };

/** Élément de solution : id d'un bloc, ou boucle avec les ids de son contenu. */
export type Sol = string | { id: string; body: string[] };

export type Level = {
  name: string; // langage à récupérer
  color: string;
  label: string; // texte affiché sur la case cible
  /**
   * Grille : "R" = départ du robot, "T" = langage à récupérer,
   * "#" = mur, "." = case libre.
   */
  grid: string[];
  /** Blocs proposés au joueur (déjà mélangés). Tous doivent être utilisés. */
  blocks: Block[];
  /** Programme correct — utilisé par le bouton Indice. */
  solution: Sol[];
};

/*
 * Solutions (ne pas montrer aux joueurs !)
 *  Étape 1 : ↑1  →3  ↑3  →1
 *  Étape 2 : ↑1  répéter 3 fois [ →2  ↑2 ]  →1
 *  Étape 3 : →1  répéter 3 fois [ ↑2  →2 ]  ↑3  ←4
 * Chaque grille a été vérifiée : un seul programme (ordre + contenu des boucles) mène au langage.
 */
export const LEVELS: Level[] = [
  {
    name: "HTML",
    color: "#e34f26",
    label: "</>",
    grid: ["..#.T", ".#..#", "#.#..", "....#", "R..#."],
    blocks: [
      { type: "move", id: "a", dir: "U", n: 3 },
      { type: "move", id: "b", dir: "R", n: 1 },
      { type: "move", id: "c", dir: "U", n: 1 },
      { type: "move", id: "d", dir: "R", n: 3 },
    ],
    solution: ["c", "d", "a", "b"],
  },
  {
    name: "CSS",
    color: "#2965f1",
    label: "{ }",
    grid: [
      "##.#...T",
      ".###.#.#",
      "####....",
      "..#..##.",
      "##....##",
      "##....#.",
      "....####",
      "R######.",
    ],
    blocks: [
      { type: "move", id: "c", dir: "U", n: 2 },
      { type: "repeat", id: "L", n: 3 },
      { type: "move", id: "d", dir: "R", n: 1 },
      { type: "move", id: "a", dir: "U", n: 1 },
      { type: "move", id: "b", dir: "R", n: 2 },
    ],
    solution: ["a", { id: "L", body: ["b", "c"] }, "d"],
  },
  {
    name: "PHP",
    color: "#8892bf",
    label: "<?",
    grid: [
      "#.#T....#.",
      ".###..#..#",
      "..####..##",
      ".###....##",
      "#####.###.",
      "......####",
      "#...######",
      "#.......##",
      "#.###..#..",
      "R.########",
    ],
    blocks: [
      { type: "move", id: "d", dir: "U", n: 3 },
      { type: "move", id: "b", dir: "U", n: 2 },
      { type: "repeat", id: "L", n: 3 },
      { type: "move", id: "e", dir: "L", n: 4 },
      { type: "move", id: "a", dir: "R", n: 1 },
      { type: "move", id: "c", dir: "R", n: 2 },
    ],
    solution: ["a", { id: "L", body: ["b", "c"] }, "d", "e"],
  },
];

/** Code / indice affiché à la fin du mini-jeu (à adapter pour ton escape game). */
export const FINAL_SECRET = "";

/** Durée du compte à rebours en secondes (mettre 0 pour masquer le minuteur). */
export const TIME_LIMIT = 0;

/** Nombre d'indices disponibles pour toute la partie. */
export const HINTS = 2;
