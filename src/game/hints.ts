import { CODE_LENGTH } from "./clues";
import {
  CLUE_IDS,
  type ClueId,
  type DocumentId,
  type Flag,
  type ItemId,
} from "./types";

/*
 * The hint button: three hints for the whole run, counted by the server
 * (game_run.hints) so a reload does not give them back. Each goal of the
 * game has two levels, a nudge then where to click. They say where to look
 * and what to do, never an answer or a digit (public repo).
 */

/** Maximum hints per run. */
export const MAX_HINTS = 3;

const GOALS = {
  carnet: [
    "Avant de chercher, il vous faut de quoi noter. Regardez bien autour de vous, dans l'amphithéâtre.",
    "Le carnet de route est posé sur le bureau, devant le tableau de l'amphithéâtre : cliquez dessus.",
  ],
  batteries: [
    "Au 1er étage, la salle 105 a gardé une trace du dernier cours.",
    "Salle 105 : sur le tableau blanc, un mot est souligné trois fois. Cliquez dessus.",
  ],
  robot: [
    "Au 1er étage, l'ordinateur portable de la salle 102 est resté allumé.",
    "Salle 102 : ouvrez l'app BlocBot du Mac et guidez le robot jusqu'aux trois langages ; le chiffre s'affiche à la fin.",
  ],
  "badge-studio": [
    "La porte du studio ne s'ouvre qu'avec un badge. Quelqu'un l'a oublié là où on se lave les mains, à l'étage.",
    "Toilettes du 1er étage, dans la cabine : le badge du studio est posé sur le petit lavabo d'angle. Cliquez dessus.",
  ],
  sondage: [
    "Le bureau de Fatima est fermé à clé. En salle de pause, une feuille sur la table parle des goûts de chacun.",
    "Salle de pause : lisez la feuille posée sur la table, à côté du scanner. Retenez la boisson de Fatima.",
  ],
  cafe: [
    "Faire plaisir à Fatima pourrait vous ouvrir des portes. La machine à café du hall marche toujours.",
    "Hall : cliquez sur la machine à café et choisissez la boisson préférée de Fatima, celle du sondage.",
  ],
  cles: [
    "La machine a servi quelque chose de bien plus utile qu'un café.",
    "Retournez à la machine à café du hall et cliquez sur les clés au fond du gobelet.",
  ],
  ouverture: [
    "Au studio, l'appareil photo sur son pied attend le bon réglage.",
    "Studio : tournez la molette d'ouverture jusqu'à ce que la photo du plot soit nette, puis déclenchez.",
  ],
  copie: [
    "Une copie d'interro a été oubliée dans une salle du rez-de-chaussée, près du hall.",
    "Ramassez la copie d'interro en salle 003, puis passez-la au scanner de la salle de pause.",
  ],
  scanner: [
    "Votre copie d'interro cache sa note : une machine saurait la lire.",
    "Salle de pause : cliquez sur le scanner avec la copie d'interro dans votre inventaire.",
  ],
  affiche: [
    "Le BDE prépare une soirée : son affiche est quelque part au rez-de-chaussée.",
    "Couloir multimédia, près du panneau d'affichage : sur l'affiche du BDE, cliquez sur le chiffre de la date.",
  ],
  trioux: [
    "La salle 002F, dans le couloir multimédia : M. Trioux a laissé quelque chose au tableau.",
    "Salle 002F : sur le post projeté au tableau, cliquez sur la durée du stage.",
  ],
  "emploi-du-temps": [
    "Les chiffres ne suffisent pas : il faut leur ordre. Près du secrétariat, une porte porte un QR code.",
    "Le QR code du local électrique mène au profil de F. Atmania, qui parle d'un emploi du temps : celui de la vitrine des casiers.",
  ],
  ordre: [
    "Chaque indice correspond à un cours de l'emploi du temps des casiers : la matière, la salle.",
    "Tapez les chiffres dans l'ordre des cours de la journée, sur le coffre : bureau à côté des casiers, tout au fond.",
  ],
  badge: [
    "Le coffre est ouvert : il contient quelque chose d'utile.",
    "Cliquez sur le coffre ouvert pour prendre ce qu'il contient.",
  ],
  sortie: [
    "Un badge, ça s'utilise sur un badgeur. Cherchez la sortie.",
    "La porte vitrée du couloir : passez le badge sur le lecteur à sa droite.",
  ],
} as const satisfies Record<string, readonly [string, string]>;

type Goal = keyof typeof GOALS;

/** Every hint: "<goal>:<level>". */
export const HINT_IDS = Object.keys(GOALS).flatMap((goal) => [
  `${goal}:1`,
  `${goal}:2`,
]) as HintId[];
export type HintId = `${Goal}:${1 | 2}`;

export function isHintId(value: unknown): value is HintId {
  return typeof value === "string" && (HINT_IDS as string[]).includes(value);
}

export function hintText(id: HintId): string {
  const [goal, level] = id.split(":") as [Goal, "1" | "2"];
  return GOALS[goal][level === "1" ? 0 : 1];
}

/** Scenes near each clue: a missing clue around the player comes first. */
const CLUE_SCENES: Record<ClueId, readonly string[]> = {
  batteries: ["e1-salle-105", "e1-couloir-105", "e1-porte-105"],
  robot: ["e1-salle-102"],
  ouverture: ["rdc-studio", "rdc-studio-entree", "rdc-couloir-studio"],
  interro: ["rdc-salle-003", "rdc-hall-salle-003", "rdc-salle-pause"],
  affiche: ["rdc-couloir-multimedia", "rdc-hall-toilettes", "rdc-hall"],
  trioux: ["rdc-salle-02f", "rdc-salle-02f-porte"],
};

type HintState = {
  sceneId: string;
  inventory: readonly ItemId[];
  pickedUp: readonly ItemId[];
  flags: readonly Flag[];
  clues: Partial<Record<ClueId, string>>;
  timetable: readonly ClueId[] | null;
  /** Papers already read (DocumentView) */
  documentsRead: readonly DocumentId[];
};

/** What the player should do next, most useful first. */
function goals(state: HintState): Goal[] {
  if (!state.pickedUp.includes("carnet")) return ["carnet"];
  if (state.flags.includes("coffre-ouvert")) {
    return state.pickedUp.includes("badge") ? ["sortie"] : ["badge"];
  }
  const missing = CLUE_IDS.filter((id) => !state.clues[id]);
  // Around the player first, then the order of the list.
  missing.sort(
    (a, b) =>
      Number(!CLUE_SCENES[a].includes(state.sceneId)) -
      Number(!CLUE_SCENES[b].includes(state.sceneId)),
  );
  const toGoal = (id: ClueId): Goal =>
    id === "interro"
      ? state.inventory.includes("copie-interro")
        ? "scanner"
        : "copie"
      : id === "ouverture" && !state.inventory.includes("badge-studio")
        ? "badge-studio"
        : id;
  const list: Goal[] = missing.map(toGoal);
  if (missing.length < CODE_LENGTH / 2 && !state.timetable) {
    list.push("emploi-du-temps");
  }
  if (missing.length === 0) {
    if (!state.timetable) list.push("emploi-du-temps");
    // The safe is in Fatima's office: her keys first.
    if (!state.inventory.includes("cles-bureau")) {
      list.push(
        state.flags.includes("cles-tombees")
          ? "cles"
          : state.documentsRead.includes("sondage-cafe")
            ? "cafe"
            : "sondage",
      );
    }
    list.push("ordre");
  }
  return list;
}

/**
 * The next hint to give: the nudge of the first goal, then its details,
 * then the next goal. null when every useful hint was already given.
 */
export function nextHint(
  state: HintState,
  taken: readonly HintId[],
): HintId | null {
  for (const goal of goals(state)) {
    for (const level of [1, 2] as const) {
      const id: HintId = `${goal}:${level}`;
      if (!taken.includes(id)) return id;
    }
  }
  return null;
}
