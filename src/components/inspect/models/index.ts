import type { ComponentType } from "react";
import type { ObjectId } from "@/game/types";
import { Coffret } from "./Coffret";

/** Props every inspectable model receives from InspectView. */
export type ModelProps = {
  /** Animate the camera to a named view of the object (objects.ts → views) */
  focus: (view: string) => void;
  /** Animate the camera back to the overview */
  resetView: () => void;
};

export const MODELS: Record<ObjectId, ComponentType<ModelProps>> = {
  coffret: Coffret,
};
