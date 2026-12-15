import { create } from "zustand";
import { evaluate } from "./conditions";
import { getScene, START_SCENE_ID } from "./scenes";
import type {
  ClueId,
  DeviceId,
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
  device: DeviceId | null;
  notebookOpen: boolean;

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
  closeClue: () => void;
  openDevice: (device: DeviceId) => void;
  closeDevice: () => void;
  openNotebook: () => void;
  closeNotebook: () => void;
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
  device: null,
  notebookOpen: false,
  addClue: (clue, digit) =>
    set((s) => ({ clues: { ...s.clues, [clue]: digit } })),
  openClue: (clue) => set({ clue }),
  closeClue: () => set({ clue: null }),
  openDevice: (device) => set({ device }),
  closeDevice: () => set({ device: null }),
  openNotebook: () => set({ notebookOpen: true }),
  closeNotebook: () => set({ notebookOpen: false }),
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
