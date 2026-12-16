/*
 * The 18 drinks of the hall's machine, as on its panel: two columns of nine
 * under the sugar buttons. Which one drops the keys is only known by the
 * server (PUZZLE_ANSWERS, puzzle "cafe"): the id is what is sent.
 */

export type Drink = {
  id: string;
  name: string;
  /** Liquid in the cup, and the foam on top (milk drinks) */
  color: string;
  foam?: string;
  /** Coffee beans are ground first */
  grind: boolean;
};

const coffee = (
  id: string,
  name: string,
  color: string,
  foam?: string,
): Drink => ({ id, name, color, foam, grind: true });
const other = (
  id: string,
  name: string,
  color: string,
  foam?: string,
): Drink => ({ id, name, color, foam, grind: false });

export const LEFT_DRINKS: Drink[] = [
  coffee("espresso", "Espresso", "#3b2314", "#8a5a35"),
  coffee("espresso-long", "Espresso long", "#3b2314", "#7a4c2c"),
  coffee("espresso-au-lait", "Espresso au lait", "#6b4428", "#c9a27c"),
  coffee("macchiato", "Macchiato", "#4a2c18", "#e8dcc8"),
  coffee("cappuccino", "Cappuccino", "#6b4428", "#e6d3b8"),
  coffee("mocaccino", "Mocaccino", "#4a2a1c", "#d8c2a8"),
  coffee(
    "cafe-viennois-noisette",
    "Café viennois noisette",
    "#5a3820",
    "#f3ece0",
  ),
  coffee("latte-macchiato", "Latte macchiato", "#b08a64", "#f1e8da"),
  other("potage-provencal", "Potage provençal", "#c8642c"),
];

export const RIGHT_DRINKS: Drink[] = [
  coffee("cafe-latte-noisette", "Café latte noisette", "#8a6240", "#e9dcc6"),
  coffee("cappuccino-noisette", "Cappuccino noisette", "#6b4428", "#e6d3b8"),
  other("boisson-cacao", "Boisson cacao", "#4a2818"),
  other("boisson-cacao-lait", "Boisson cacao & lait", "#6e4126", "#b89272"),
  other(
    "chocolat-viennois-noisette",
    "Chocolat viennois noisette",
    "#4a2818",
    "#f3ece0",
  ),
  other("the-vert-menthe", "Thé vert menthe", "#9a8f3c"),
  coffee("cafe-court", "Café court", "#3b2314", "#8a5a35"),
  coffee("cafe-long", "Café long", "#3b2314", "#7a4c2c"),
  coffee("cafe-au-lait", "Café au lait", "#8a6240", "#d9c4a8"),
];
