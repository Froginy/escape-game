/**
 * Shared game vocabulary. Flags and items are closed lists so a typo in a
 * scene config fails typecheck and zod validation instead of silently never matching.
 */

export const FLAGS = ["tiroir-ouvert", "cadenas-ouvert"] as const;
export type Flag = (typeof FLAGS)[number];

export const ITEM_IDS = ["cle"] as const;
export type ItemId = (typeof ITEM_IDS)[number];

export const OBJECT_IDS = ["coffret"] as const;
export type ObjectId = (typeof OBJECT_IDS)[number];

export const PUZZLE_IDS = ["cadenas-b"] as const;
export type PuzzleId = (typeof PUZZLE_IDS)[number];

/** Angles in config files are in degrees (what edit mode prints). */
export type Angle = { yaw: number; pitch: number };

export type Condition =
  | { flag: Flag }
  | { notFlag: Flag }
  | { hasItem: ItemId }
  | { all: Condition[] }
  | { any: Condition[] };

export type MarkerAction =
  | { type: "inspect"; objectId: ObjectId }
  | { type: "puzzle"; puzzleId: PuzzleId }
  /** Adds the item to the inventory; the marker hides itself once picked up. */
  | { type: "pickup"; itemId: ItemId }
  | { type: "message"; text: string };

export type SceneMarker = Angle & {
  id: string;
  label: string;
  /** Visual style of the hotspot */
  icon?: "inspect" | "puzzle" | "pickup" | "info";
  visibleWhen?: Condition;
  action: MarkerAction;
};

export type SceneLink = Angle & { to: string };

export type SceneConfig = {
  id: string;
  name: string;
  /** Logical panorama id, key of assets-manifest.json `panos` */
  panorama: string;
  /** First matching variant wins, otherwise `panorama` is used */
  variants?: { when: Condition; panorama: string }[];
  /** Heading offset (degrees) to align orientation between viewpoints */
  sphereCorrection?: { pan?: number; tilt?: number; roll?: number };
  /** Initial view when the game starts on this scene */
  defaultView?: Angle;
  links: SceneLink[];
  markers: SceneMarker[];
};

export type GameStateSnapshot = {
  flags: readonly Flag[];
  inventory: readonly ItemId[];
};
