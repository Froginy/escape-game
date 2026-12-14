import { z } from "zod";
import { MANIFEST } from "./assets";
import {
  type Condition,
  FLAGS,
  ITEM_IDS,
  OBJECT_IDS,
  PUZZLE_IDS,
  type SceneConfig,
} from "./types";

/*
 * Scene graph. Angles are in degrees, as printed by edit mode (/play?edit=1).
 * Set `sphereCorrection` BEFORE placing links and markers: positions are in
 * viewer space, so changing the correction afterwards shifts the image under them.
 */
const RAW_SCENES: SceneConfig[] = [
  {
    id: "scene-a",
    name: "Scène A",
    panorama: "scene-a",
    variants: [
      { when: { flag: "tiroir-ouvert" }, panorama: "scene-a-tiroir-ouvert" },
    ],
    defaultView: { yaw: 0, pitch: 0 },
    links: [{ to: "scene-b", yaw: 90, pitch: -12 }],
    markers: [
      {
        id: "coffret",
        yaw: -30,
        pitch: -18,
        label: "Examiner le coffret",
        icon: "inspect",
        action: { type: "inspect", objectId: "coffret" },
      },
    ],
  },
  {
    id: "scene-b",
    name: "Scène B",
    panorama: "scene-b",
    links: [{ to: "scene-a", yaw: -90, pitch: -12 }],
    markers: [
      {
        id: "cadenas",
        yaw: 30,
        pitch: -10,
        label: "Un cadenas à code",
        icon: "puzzle",
        visibleWhen: { notFlag: "cadenas-ouvert" },
        action: { type: "puzzle", puzzleId: "cadenas-b" },
      },
      {
        id: "passage",
        yaw: 0,
        pitch: 5,
        label: "Un passage s'est ouvert",
        icon: "info",
        visibleWhen: { flag: "cadenas-ouvert" },
        action: {
          type: "message",
          text: "Le cadenas a cédé : un passage s'ouvre. (Fin de la démo)",
        },
      },
    ],
  },
];

/* ---------- Validation (runs at module load: a bad config fails dev and build) ---------- */

const angle = {
  yaw: z.number().min(-180).max(360),
  pitch: z.number().min(-90).max(90),
};

const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ flag: z.enum(FLAGS) }),
    z.strictObject({ notFlag: z.enum(FLAGS) }),
    z.strictObject({ hasItem: z.enum(ITEM_IDS) }),
    z.strictObject({ all: z.array(conditionSchema).min(1) }),
    z.strictObject({ any: z.array(conditionSchema).min(1) }),
  ]),
);

const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("inspect"), objectId: z.enum(OBJECT_IDS) }),
  z.strictObject({ type: z.literal("puzzle"), puzzleId: z.enum(PUZZLE_IDS) }),
  z.strictObject({ type: z.literal("pickup"), itemId: z.enum(ITEM_IDS) }),
  z.strictObject({ type: z.literal("message"), text: z.string().min(1) }),
]);

const panoramaId = z.string().refine((id) => id in MANIFEST.panos, {
  error: (issue) =>
    `Panorama "${String(issue.input)}" absent de assets-manifest.json (lancer bun run optimize:panos)`,
});

const sceneSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  panorama: panoramaId,
  variants: z
    .array(z.strictObject({ when: conditionSchema, panorama: panoramaId }))
    .optional(),
  sphereCorrection: z
    .strictObject({
      pan: z.number().optional(),
      tilt: z.number().optional(),
      roll: z.number().optional(),
    })
    .optional(),
  defaultView: z.strictObject(angle).optional(),
  links: z.array(z.strictObject({ to: z.string(), ...angle })),
  markers: z.array(
    z.strictObject({
      id: z.string().regex(/^[a-z0-9-]+$/),
      label: z.string().min(1),
      icon: z.enum(["inspect", "puzzle", "pickup", "info"]).optional(),
      visibleWhen: conditionSchema.optional(),
      action: actionSchema,
      ...angle,
    }),
  ),
});

const scenesSchema = z
  .array(sceneSchema)
  .min(1)
  .superRefine((scenes, ctx) => {
    const ids = new Set<string>();
    for (const scene of scenes) {
      if (ids.has(scene.id)) {
        ctx.addIssue({
          code: "custom",
          message: `Scène en double : ${scene.id}`,
        });
      }
      ids.add(scene.id);
    }
    for (const scene of scenes) {
      for (const link of scene.links) {
        if (!ids.has(link.to)) {
          ctx.addIssue({
            code: "custom",
            message: `${scene.id} : lien vers une scène inconnue "${link.to}"`,
          });
        }
      }
      const markerIds = new Set<string>();
      for (const marker of scene.markers) {
        if (markerIds.has(marker.id)) {
          ctx.addIssue({
            code: "custom",
            message: `${scene.id} : marqueur en double "${marker.id}"`,
          });
        }
        markerIds.add(marker.id);
      }
    }
  });

const parsed = scenesSchema.safeParse(RAW_SCENES);
if (!parsed.success) {
  throw new Error(
    `Configuration des scènes invalide :\n${z.prettifyError(parsed.error)}`,
  );
}

export const SCENES: readonly SceneConfig[] = RAW_SCENES;
export const SCENES_BY_ID: ReadonlyMap<string, SceneConfig> = new Map(
  SCENES.map((scene) => [scene.id, scene]),
);
export const START_SCENE_ID = SCENES[0].id;

export function getScene(id: string): SceneConfig {
  const scene = SCENES_BY_ID.get(id);
  if (!scene) throw new Error(`Scène inconnue : ${id}`);
  return scene;
}
