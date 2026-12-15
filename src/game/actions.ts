import { primeAudio } from "./audio";
import { ITEMS } from "./items";
import { useGameStore } from "./store";
import type { MarkerAction } from "./types";

/** Runs the action of a clicked marker. */
export function runMarkerAction(action: MarkerAction): void {
  const store = useGameStore.getState();
  switch (action.type) {
    case "inspect":
      store.openInspect(action.objectId);
      break;
    case "puzzle":
      store.openPuzzle(action.puzzleId);
      break;
    case "minigame":
      primeAudio(); // in the click: the laptop's chime plays a bit later
      store.openMinigame(action.minigameId);
      break;
    case "pickup":
      store.pickUp(action.itemId);
      store.showMessage(`Vous avez trouvé : ${ITEMS[action.itemId].name}`);
      break;
    case "message":
      store.showMessage(action.text);
      break;
  }
}
