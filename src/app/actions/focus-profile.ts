"use server";

import { APERTURE_STOPS } from "@/game/camera";
import { isAccepted } from "@/server/answers";

/** Stops away from the right one at which the picture is fully blurred. */
const BLUR_RANGE = 6;

/**
 * Blur of the studio camera's live view for each aperture of
 * `APERTURE_STOPS`, from 0 (sharp) to 1, so it follows the dial without a
 * request per turn. Only what the screen shows anyway: the answer itself
 * stays in `PUZZLE_ANSWERS`, and the digit is given by `checkAnswer` when
 * the player shoots. Nothing configured: blurred everywhere.
 */
export async function focusProfile(): Promise<number[]> {
  const right = APERTURE_STOPS.findIndex((stop) =>
    isAccepted("ouverture", stop),
  );
  return APERTURE_STOPS.map((_, i) =>
    right < 0 ? 1 : Math.min(1, Math.abs(i - right) / BLUR_RANGE),
  );
}
