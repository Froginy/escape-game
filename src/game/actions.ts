import { escapeDoor } from "@/app/actions/escape";
import { playBeep } from "@/components/devices/sounds";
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
      // The safe, once open: take the badge inside, or nothing left.
      if (
        action.puzzleId === "coffre" &&
        store.flags.includes("coffre-ouvert")
      ) {
        if (store.inventory.includes("badge")) {
          store.showMessage("Le coffre est vide.");
        } else {
          runMarkerAction({ type: "pickup", itemId: "badge" });
        }
        break;
      }
      store.openPuzzle(action.puzzleId);
      break;
    case "minigame":
      primeAudio(); // in the click: the laptop's chime plays a bit later
      store.openMinigame(action.minigameId);
      break;
    case "pickup":
      store.pickUp(action.itemId);
      // The notebook comes with how it works.
      if (action.itemId === "carnet") {
        store.openGuide();
        break;
      }
      if (ITEMS[action.itemId].photo) {
        store.openItem(action.itemId);
        break;
      }
      store.showMessage(
        ITEMS[action.itemId].found ??
          `Vous avez trouvé : ${ITEMS[action.itemId].name}`,
      );
      break;
    case "document":
      store.openDocument(action.documentId);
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
    case "exit":
      badgeExit();
      break;
  }
}

/** Delay between the green light and the end screen. */
const EXIT_MS = 2800;

/**
 * Badge reader of the exit. The badge is only the key in the player's hand:
 * the server decides (it accepted the safe's code), and its proof opens /fin.
 */
let badging = false;

function badgeExit(): void {
  const store = useGameStore.getState();
  primeAudio();
  if (badging || store.flags.includes("sortie")) return;
  if (!store.inventory.includes("badge")) {
    playBeep(false);
    store.showMessage(
      "Le badgeur reste muet. Sans badge du personnel, la porte ne s'ouvrira pas.",
    );
    return;
  }
  badging = true;
  escapeDoor()
    .then((result) => {
      const state = useGameStore.getState();
      if (!result.ok) {
        playBeep(false);
        state.showMessage("Bip-bip, voyant rouge : badge refusé.");
        return;
      }
      playBeep(true);
      state.stopClock(result.durationMs);
      state.setFlags(["sortie"]);
      state.showMessage(
        "Bip ! Le voyant passe au vert, la porte se déverrouille… Vous êtes dehors !",
      );
      window.setTimeout(() => window.location.assign("/fin"), EXIT_MS);
    })
    .catch(() => {
      useGameStore
        .getState()
        .showMessage("Le badgeur ne répond pas… Réessayez dans un instant.");
    })
    .finally(() => {
      badging = false;
    });
}
