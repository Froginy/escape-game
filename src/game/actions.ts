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
      store.showMessage(
        ITEMS[action.itemId].found ??
          `Vous avez trouvé : ${ITEMS[action.itemId].name}`,
      );
      break;
    case "message":
      store.showMessage(action.text);
      break;
    case "clue":
      store.openClue(action.clueId);
      break;
    case "device":
      if (
        action.deviceId === "scanner" &&
        !store.inventory.includes("copie-interro")
      ) {
        store.showMessage(
          "Un scanner, allumé. Encore faudrait-il avoir quelque chose à scanner.",
        );
        break;
      }
      primeAudio(); // in the click: the device's sounds play a bit later
      store.openDevice(action.deviceId);
      break;
  }
}
