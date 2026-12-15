import type { ObjectId } from "./types";

type Vec3 = [number, number, number];

/** A camera pose for CameraControls.setLookAt */
export type CameraView = { position: Vec3; target: Vec3 };

export type InspectableObject = {
  name: string;
  /** Key of the model component registry in components/inspect/models */
  model: ObjectId;
  /** Overview pose, used on open and on "back to overview" */
  overview: CameraView;
  /** Named detail poses, used by the model's parts (focus on a drawer, a dial…) */
  views: Record<string, CameraView>;
  /** Dolly limits, in scene units (meters) */
  distance: { min: number; max: number };
};

export const OBJECTS: Record<ObjectId, InspectableObject> = {
  coffret: {
    name: "Coffret en bois",
    model: "coffret",
    overview: { position: [0.75, 0.6, 0.95], target: [0, 0.17, 0] },
    views: {
      tiroir: { position: [0.04, 0.8, 0.72], target: [0, 0.05, 0.32] },
      // Drawer open: false bottom + keyhole (world z ≈ 0.26–0.44)
      "double-fond": { position: [0, 0.72, 0.64], target: [0, 0.05, 0.37] },
      // Hidden compartment, looking down at the note
      note: { position: [0, 0.6, 0.52], target: [0, 0.03, 0.34] },
    },
    distance: { min: 0.4, max: 2.2 },
  },
};
