/**
 * Shared game vocabulary. Flags and items are closed lists so a typo in a
 * scene config fails typecheck and zod validation instead of silently never matching.
 */

export const FLAGS = [
  "tiroir-ouvert",
  "double-fond-deverrouille",
  "cadenas-ouvert",
  "coffre-ouvert",
  /** The coffee machine served Fatima's drink: her keys lie in the cup. */
  "cles-tombees",
  /** The exit's badge reader accepted the badge: the game is won. */
  "sortie",
] as const;
export type Flag = (typeof FLAGS)[number];

export const ITEM_IDS = [
  "cle",
  "carnet",
  "copie-interro",
  "badge",
  /** Opens the studio (toilets of the 1st floor, on the sink). */
  "badge-studio",
  /** Open Fatima's office (coffee machine of the hall). */
  "cles-bureau",
] as const;
export type ItemId = (typeof ITEM_IDS)[number];

export const OBJECT_IDS = ["coffret"] as const;
export type ObjectId = (typeof OBJECT_IDS)[number];

export const PUZZLE_IDS = ["cadenas-b", "ouverture", "coffre", "cafe"] as const;
export type PuzzleId = (typeof PUZZLE_IDS)[number];

export const MINIGAME_IDS = ["robot"] as const;
export type MinigameId = (typeof MINIGAME_IDS)[number];

/**
 * Clues that each give one digit of the final code. The digits themselves
 * only exist on the server (CLUE_DIGITS), the client learns them once found.
 */
export const CLUE_IDS = [
  "batteries",
  "robot",
  "ouverture",
  "interro",
  "trioux",
  "affiche",
] as const;
export type ClueId = (typeof CLUE_IDS)[number];

/** Papers to read in close-up, without a digit (src/game/documents.ts). */
export const DOCUMENT_IDS = ["sondage-cafe"] as const;
export type DocumentId = (typeof DOCUMENT_IDS)[number];

/** Devices of the rooms with their own close-up view (components/devices). */
export const DEVICE_IDS = [
  "appareil-photo",
  "scanner",
  "telephone",
  "emploi-du-temps",
  "machine-cafe",
] as const;
export type DeviceId = (typeof DEVICE_IDS)[number];

/** 3D objects that can be drawn inside a panorama (viewer/pano-objects). */
export const PANO_MODEL_IDS = [
  "coffret",
  "appareil-photo",
  "scanner",
  "carnet",
  "coffre",
  "badgeuse",
  "badge-studio",
] as const;
export type PanoModelId = (typeof PANO_MODEL_IDS)[number];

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
  | { type: "minigame"; minigameId: MinigameId }
  /** Adds the item to the inventory; the marker hides itself once picked up. */
  | { type: "pickup"; itemId: ItemId }
  | { type: "message"; text: string }
  /** Shows the close-up photo of a clue and writes it in the notebook. */
  | { type: "clue"; clueId: ClueId }
  | { type: "device"; deviceId: DeviceId }
  /** Close-up of a paper (DocumentView). */
  | { type: "document"; documentId: DocumentId }
  /** Badge reader of the exit: with the badge, the server checks the safe was opened. */
  | { type: "exit" };

export type SceneMarker = Angle & {
  id: string;
  label: string;
  /** Visual style of the hotspot */
  icon?: "inspect" | "puzzle" | "pickup" | "info";
  visibleWhen?: Condition;
  /** Image laid over a screen of the photo; clicking it runs the action too. */
  screen?: {
    image: string;
    /** Top left, top right, bottom right, bottom left */
    corners: [Angle, Angle, Angle, Angle];
    /** Below 1: the wall shows through (image projected on a board…) */
    opacity?: number;
  };
  /** false: no hotspot, only the `screen` plaque (seen from too far for a circle). */
  hotspot?: false;
  action: MarkerAction;
};

export type SceneLink = Angle & {
  to: string;
  /**
   * Locked door: a padlock instead of the arrow, and `message` on a click,
   * until `until` holds (the badge, the keys…).
   */
  locked?: { until: Condition; message: string };
  /**
   * View on arrival in `to` (degrees, in `to`'s panorama). By default the
   * player faces away from the link back, i.e. keeps walking forward; set this
   * when that is wrong (a turning staircase, a door opening sideways…).
   */
  arrival?: Angle;
};

/**
 * A 3D object drawn inside the panorama, resting on a horizontal surface
 * (table, floor…). Clicking it opens its inspection view.
 * `yaw`/`pitch`: where the center of its base touches the surface (edit mode).
 */
export type PlacedObject = Angle & {
  model: PanoModelId;
  label: string;
  /** What a click does (e.g. inspect the object, use the device). */
  action: MarkerAction;
  /**
   * Height of the camera above the surface, in meters. With `pitch` it sets
   * the distance (cameraHeight / tan(-pitch)), so `pitch` must be negative.
   */
  cameraHeight: number;
  /** Extra rotation around the vertical axis, degrees (0: front faces the camera) */
  rotation?: number;
  /** Size in the panorama (the inspection model keeps its own scale) */
  scale?: number;
  /**
   * Radius (m) of the supporting surface around the object that receives its
   * cast shadows (a disc: e.g. a round tabletop). Beyond it, no shadow.
   */
  surfaceRadius?: number;
};

/**
 * Light source visible in the photo (ceiling lamp, spot, window…). Used to light the
 * 3D objects placed in the panorama and to cast their shadows in the right
 * direction. `yaw`/`pitch`: center of the lamp (edit mode).
 */
export type SceneLight = Angle & {
  /** Height of the lamp above the camera, in meters (ceiling height − camera height) */
  height: number;
  /** Relative strength: 1 for the main source, ~0.2 for a distant spot */
  intensity: number;
  /** Size of the lamp in meters: larger = softer shadow edges */
  size?: number;
  /** Light color (default warm white); e.g. cooler for a window */
  color?: string;
};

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
  placedObjects?: PlacedObject[];
  lights?: SceneLight[];
};

export type GameStateSnapshot = {
  flags: readonly Flag[];
  inventory: readonly ItemId[];
};
