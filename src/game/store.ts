import { create } from "zustand";
import { evaluate } from "./conditions";
import type { HintId } from "./hints";
import { getScene, START_SCENE_ID } from "./scenes";
import type {
  ClueId,
  DeviceId,
  DocumentId,
  Flag,
  ItemId,
  MinigameId,
  ObjectId,
  PuzzleId,
  SceneConfig,
} from "./types";

type GameState = {
  sceneId: string;
  flags: Flag[];
  inventory: ItemId[];
  /** Every item ever picked up, so pickup markers/parts stay hidden after use */
  pickedUp: ItemId[];
  inspecting: ObjectId | null;
  puzzle: PuzzleId | null;
  minigame: MinigameId | null;
  message: string | null;
  /** Digits found so far, by clue (given by the server). */
  clues: Partial<Record<ClueId, string>>;
  /** Clue whose close-up is shown */
  clue: ClueId | null;
  /** Inventory item whose close-up is shown (ItemView) */
  viewedItem: ItemId | null;
  device: DeviceId | null;
  notebookOpen: boolean;
  /** How the notebook works (NotebookGuide), shown when it is picked up */
  guideOpen: boolean;
  /** Hints given in this run (counted by the server), oldest first */
  hints: HintId[];
  hintOpen: boolean;
  /** Paper read in close-up (DocumentView) */
  document: DocumentId | null;
  /** Papers read at least once (for the hints) */
  documentsRead: DocumentId[];
  /**
   * Item flying from where it lay to the inventory (ItemFlight): its pose
   * in the camera's frame (column-major 4×4) and the view's vertical fov.
   * The pickup runs once it lands.
   */
  flight: ItemFlight | null;
  /** Order of the key lessons of the timetable, once read (from the server) */
  timetable: ClueId[] | null;
  /** Start of the run on this device's clock (from the server's elapsed time) */
  runStartedAt: number | null;
  /** Final time of the run, given by the server at the exit */
  runDurationMs: number | null;

  setScene: (sceneId: string) => void;
  setFlag: (flag: Flag) => void;
  setFlags: (flags: readonly Flag[]) => void;
  clearFlag: (flag: Flag) => void;
  pickUp: (item: ItemId) => void;
  removeItem: (item: ItemId) => void;
  openInspect: (objectId: ObjectId) => void;
  closeInspect: () => void;
  openPuzzle: (puzzleId: PuzzleId) => void;
  closePuzzle: () => void;
  openMinigame: (minigame: MinigameId) => void;
  closeMinigame: () => void;
  showMessage: (text: string) => void;
  dismissMessage: () => void;
  addClue: (clue: ClueId, digit: string) => void;
  openClue: (clue: ClueId) => void;
  openItem: (item: ItemId) => void;
  closeItem: () => void;
  closeClue: () => void;
  openDevice: (device: DeviceId) => void;
  setTimetable: (order: ClueId[]) => void;
  closeDevice: () => void;
  openNotebook: () => void;
  closeNotebook: () => void;
  openGuide: () => void;
  closeGuide: () => void;
  setHints: (hints: HintId[]) => void;
  openHint: () => void;
  closeHint: () => void;
  openDocument: (document: DocumentId) => void;
  closeDocument: () => void;
  startFlight: (flight: ItemFlight) => void;
  endFlight: () => void;
  startClock: (elapsedMs: number) => void;
  stopClock: (durationMs: number) => void;
};

export type ItemFlight = {
  itemId: ItemId;
  matrix: number[];
  vFov: number;
  /** Panorama of the room, lights the item like the room does */
  envUrl?: string;
};

export const useGameStore = create<GameState>()((set) => ({
  sceneId: START_SCENE_ID,
  flags: [],
  inventory: [],
  pickedUp: [],
  inspecting: null,
  puzzle: null,
  minigame: null,
  message: null,

  setScene: (sceneId) => set({ sceneId }),
  setFlag: (flag) =>
    set((s) => (s.flags.includes(flag) ? s : { flags: [...s.flags, flag] })),
  setFlags: (flags) =>
    set((s) => {
      const next = flags.filter((f) => !s.flags.includes(f));
      return next.length ? { flags: [...s.flags, ...next] } : s;
    }),
  clearFlag: (flag) =>
    set((s) =>
      s.flags.includes(flag) ? { flags: s.flags.filter((f) => f !== flag) } : s,
    ),
  pickUp: (item) =>
    set((s) =>
      s.pickedUp.includes(item)
        ? s
        : {
            inventory: [...s.inventory, item],
            pickedUp: [...s.pickedUp, item],
          },
    ),
  removeItem: (item) =>
    set((s) => ({ inventory: s.inventory.filter((i) => i !== item) })),
  openInspect: (objectId) => set({ inspecting: objectId }),
  closeInspect: () => set({ inspecting: null }),
  openPuzzle: (puzzleId) => set({ puzzle: puzzleId }),
  closePuzzle: () => set({ puzzle: null }),
  openMinigame: (minigame) => set({ minigame }),
  closeMinigame: () => set({ minigame: null }),
  showMessage: (text) => set({ message: text }),
  dismissMessage: () => set({ message: null }),
  clues: {},
  clue: null,
  viewedItem: null,
  device: null,
  notebookOpen: false,
  timetable: null,
  addClue: (clue, digit) =>
    set((s) => ({ clues: { ...s.clues, [clue]: digit } })),
  openClue: (clue) => set({ clue }),
  closeClue: () => set({ clue: null }),
  openItem: (item) => set({ viewedItem: item }),
  closeItem: () => set({ viewedItem: null }),
  openDevice: (device) => set({ device, notebookOpen: false }),
  setTimetable: (order) => set({ timetable: order }),
  closeDevice: () => set({ device: null }),
  openNotebook: () => set({ notebookOpen: true }),
  closeNotebook: () => set({ notebookOpen: false }),
  guideOpen: false,
  openGuide: () => set({ guideOpen: true }),
  closeGuide: () => set({ guideOpen: false }),
  hints: [],
  hintOpen: false,
  setHints: (hints) => set({ hints }),
  openHint: () => set({ hintOpen: true }),
  closeHint: () => set({ hintOpen: false }),
  document: null,
  documentsRead: [],
  openDocument: (document) =>
    set((s) => ({
      document,
      documentsRead: s.documentsRead.includes(document)
        ? s.documentsRead
        : [...s.documentsRead, document],
    })),
  closeDocument: () => set({ document: null }),
  flight: null,
  startFlight: (flight) => set({ flight }),
  endFlight: () => set({ flight: null }),
  runStartedAt: null,
  runDurationMs: null,
  startClock: (elapsedMs) =>
    set({ runStartedAt: Date.now() - elapsedMs, runDurationMs: null }),
  stopClock: (durationMs) => set({ runDurationMs: durationMs }),
}));

type Snapshot = Pick<GameState, "flags" | "inventory" | "pickedUp">;

/** Panorama id to display for a scene, given the current state. */
export function resolvePanorama(scene: SceneConfig, state: Snapshot): string {
  const variant = scene.variants?.find((v) => evaluate(v.when, state));
  return variant?.panorama ?? scene.panorama;
}

/** Markers of a scene that should be visible in the current state. */
export function visibleMarkers(scene: SceneConfig, state: Snapshot) {
  return scene.markers.filter(
    (m) =>
      evaluate(m.visibleWhen, state) &&
      !(m.action.type === "pickup" && state.pickedUp.includes(m.action.itemId)),
  );
}

export function currentScene(): SceneConfig {
  return getScene(useGameStore.getState().sceneId);
}
