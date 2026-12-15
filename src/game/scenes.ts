import { z } from "zod";
import { MANIFEST } from "./assets";
import {
  type Condition,
  FLAGS,
  ITEM_IDS,
  MINIGAME_IDS,
  OBJECT_IDS,
  PUZZLE_IDS,
  type SceneConfig,
} from "./types";

/*
 * Scene graph: the IUT, ground floor ("rdc-") and first floor ("e1-").
 * Angles are in degrees, as printed by edit mode (/play?edit=1). Links point
 * at the doorway / corridor leading to the next viewpoint; every link has its
 * way back. Arriving in a scene, the view faces away from the link back (you
 * keep walking forward), see PanoramaViewer.
 * Set `sphereCorrection` BEFORE placing links and markers: positions are in
 * viewer space, so changing the correction afterwards shifts the image under them.
 *
 * No puzzles yet: only navigation. The 3D box (placedObjects) and markers
 * come back once the game content is written.
 */
const RAW_SCENES: SceneConfig[] = [
  /* ---------- Ground floor: hall ---------- */
  {
    id: "rdc-hall",
    name: "Hall",
    panorama: "rdc-hall",
    defaultView: { yaw: 5, pitch: 0 },
    links: [
      { to: "rdc-hall-salle-003", yaw: 5, pitch: -15 },
      { to: "rdc-acces-secretariat", yaw: 96, pitch: -15 },
      { to: "rdc-hall-toilettes", yaw: 175, pitch: -15 },
      // "Accès étage" door: the main staircase. Arrive facing the landing doors.
      {
        to: "e1-palier-escalier",
        yaw: 50.5, // halfway: arrows < 45° apart overlap
        pitch: -15,
        arrival: { yaw: 0, pitch: 0 },
      },
    ],
    markers: [],
  },
  {
    id: "rdc-hall-salle-003",
    name: "Hall, devant la salle 003",
    panorama: "rdc-hall-salle-003",
    links: [
      { to: "rdc-hall", yaw: 0, pitch: -15 },
      { to: "rdc-salle-003", yaw: 88, pitch: -15 },
      { to: "rdc-portes-coupe-feu", yaw: -167, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-salle-003",
    name: "Salle 003",
    panorama: "rdc-salle-003",
    links: [{ to: "rdc-hall-salle-003", yaw: 160, pitch: -15 }],
    markers: [],
  },
  {
    id: "rdc-hall-toilettes",
    name: "Hall, côté toilettes",
    panorama: "rdc-hall-toilettes",
    links: [
      { to: "rdc-hall", yaw: 5, pitch: -15 },
      { to: "rdc-couloir-multimedia", yaw: -175, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-couloir-multimedia",
    name: "Couloir multimédia",
    panorama: "rdc-couloir-multimedia",
    links: [
      { to: "rdc-hall-toilettes", yaw: 44, pitch: -15 },
      { to: "rdc-couloir-escalier", yaw: -136, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-couloir-escalier",
    name: "Couloir de l'escalier",
    panorama: "rdc-couloir-escalier",
    links: [
      { to: "rdc-couloir-multimedia", yaw: 165, pitch: -15 },
      // Double door next to the stairwell: the back of the amphitheatre,
      // arrive facing the board.
      {
        to: "rdc-amphi-tableau",
        yaw: -108,
        pitch: -15,
        arrival: { yaw: -25, pitch: 0 },
      },
      // The stairs behind the door lead to the end of the 1st floor corridor:
      // arrive looking down the corridor, not at the wall.
      {
        to: "e1-fond-couloir",
        yaw: -51,
        pitch: -15,
        arrival: { yaw: -87, pitch: 0 },
      },
    ],
    markers: [],
  },

  /* ---------- Ground floor: studio corridor, to the glass door ---------- */
  {
    id: "rdc-portes-coupe-feu",
    name: "Portes coupe-feu",
    panorama: "rdc-portes-coupe-feu",
    links: [
      { to: "rdc-hall-salle-003", yaw: 178, pitch: -15 },
      { to: "rdc-couloir-studio", yaw: 4, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-couloir-studio",
    name: "Couloir du studio",
    panorama: "rdc-couloir-studio",
    links: [
      { to: "rdc-portes-coupe-feu", yaw: 86, pitch: -15 },
      { to: "rdc-couloir-entree", yaw: -94, pitch: -15 },
      { to: "rdc-studio-entree", yaw: -33, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-studio-entree",
    name: "Studio",
    panorama: "rdc-studio-entree",
    links: [
      { to: "rdc-couloir-studio", yaw: 178, pitch: -15 },
      { to: "rdc-studio", yaw: 5, pitch: -25 },
    ],
    markers: [],
  },
  {
    id: "rdc-studio",
    name: "Studio, plateau",
    panorama: "rdc-studio",
    links: [{ to: "rdc-studio-entree", yaw: 60, pitch: -25 }],
    markers: [],
  },
  {
    id: "rdc-couloir-entree",
    name: "Couloir",
    panorama: "rdc-couloir-entree",
    links: [
      { to: "rdc-couloir-studio", yaw: -9, pitch: -15 },
      { to: "rdc-porte-vitree", yaw: 171, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-porte-vitree",
    name: "Porte vitrée",
    panorama: "rdc-porte-vitree",
    links: [{ to: "rdc-couloir-entree", yaw: 172, pitch: -15 }],
    markers: [],
  },

  /* ---------- Ground floor: secretariat ---------- */
  {
    id: "rdc-acces-secretariat",
    name: "Accès secrétariat",
    panorama: "rdc-acces-secretariat",
    links: [
      { to: "rdc-hall", yaw: -92, pitch: -15 },
      { to: "rdc-couloir-secretariat", yaw: 87, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-couloir-secretariat",
    name: "Couloir du secrétariat",
    panorama: "rdc-couloir-secretariat",
    links: [
      { to: "rdc-acces-secretariat", yaw: 59, pitch: -15 },
      { to: "rdc-casiers", yaw: 177, pitch: -15 },
      // Double door at the end: the amphitheatre, looking into it.
      {
        to: "rdc-amphi-entree",
        yaw: -125,
        pitch: -15,
        arrival: { yaw: -40, pitch: -10 },
      },
    ],
    markers: [],
  },
  {
    id: "rdc-casiers",
    name: "Casiers",
    panorama: "rdc-casiers",
    links: [
      { to: "rdc-couloir-secretariat", yaw: -149, pitch: -15 },
      { to: "rdc-porte-salle-pause", yaw: -14, pitch: -15 },
      { to: "rdc-bureau", yaw: 8, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-bureau",
    name: "Bureau",
    panorama: "rdc-bureau",
    links: [
      { to: "rdc-casiers", yaw: -170, pitch: -15 },
      { to: "rdc-bureau-2", yaw: 60, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-bureau-2",
    name: "Grand bureau",
    panorama: "rdc-bureau-2",
    links: [{ to: "rdc-bureau", yaw: -94, pitch: -15 }],
    markers: [],
  },
  {
    id: "rdc-porte-salle-pause",
    name: "Devant la salle de pause",
    panorama: "rdc-porte-salle-pause",
    links: [
      { to: "rdc-casiers", yaw: -160, pitch: -15 },
      { to: "rdc-salle-pause", yaw: 0, pitch: -20 },
    ],
    markers: [],
  },
  {
    id: "rdc-amphi-entree",
    name: "Amphithéâtre, entrée",
    panorama: "rdc-amphi-entree",
    links: [
      { to: "rdc-couloir-secretariat", yaw: 25, pitch: -15 },
      { to: "rdc-amphi-allee", yaw: -30, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-amphi-allee",
    name: "Amphithéâtre, allée",
    panorama: "rdc-amphi-allee",
    links: [
      {
        to: "rdc-amphi-entree",
        yaw: 170,
        pitch: -15,
        arrival: { yaw: 25, pitch: 0 },
      },
      { to: "rdc-amphi-tableau", yaw: -40, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-amphi-tableau",
    name: "Amphithéâtre, devant le tableau",
    panorama: "rdc-amphi-tableau",
    links: [
      { to: "rdc-amphi-allee", yaw: 70, pitch: -15 },
      // Door at the back (exit sign, left of the posters): the corridor of
      // the staircase.
      {
        to: "rdc-couloir-escalier",
        yaw: -93,
        pitch: -15,
        arrival: { yaw: 165, pitch: 0 },
      },
    ],
    markers: [],
  },
  {
    id: "rdc-salle-pause",
    name: "Salle de pause",
    panorama: "rdc-salle-pause",
    links: [{ to: "rdc-porte-salle-pause", yaw: 152, pitch: -15 }],
    markers: [],
  },

  /* ---------- First floor ---------- */
  {
    id: "e1-palier-escalier",
    name: "Palier du grand escalier",
    panorama: "e1-palier-escalier",
    links: [
      { to: "rdc-hall", yaw: -125, pitch: -30 },
      // Through the doors: the corridor, arrive facing its long side.
      {
        to: "e1-couloir-toilettes",
        yaw: 0,
        pitch: -15,
        arrival: { yaw: 180, pitch: 0 },
      },
    ],
    markers: [],
  },
  {
    id: "e1-salle-102",
    name: "Salle 102",
    panorama: "e1-salle-102",
    links: [{ to: "e1-couloir-toilettes", yaw: -22, pitch: -15 }],
    markers: [
      {
        id: "pc-portable",
        // On the keyboard, so the preview on the screen stays visible.
        yaw: -151.88,
        pitch: -29.8,
        label: "Utiliser l'ordinateur",
        icon: "inspect",
        screen: {
          image: "/ui/robot-preview.webp",
          corners: [
            { yaw: -156.88, pitch: -21.8 },
            { yaw: -147.7, pitch: -21.55 },
            { yaw: -147.36, pitch: -27.13 },
            { yaw: -156.9, pitch: -27.38 },
          ],
        },
        action: { type: "minigame", minigameId: "robot" },
      },
    ],
  },
  {
    id: "e1-porte-105",
    name: "Devant la salle 105",
    panorama: "e1-porte-105",
    links: [
      { to: "e1-couloir-105", yaw: 180, pitch: -20 },
      { to: "e1-salle-105", yaw: 0, pitch: -20 },
    ],
    markers: [],
  },
  {
    id: "e1-entree-toilettes",
    name: "Entrée des toilettes, 1er étage",
    panorama: "e1-entree-toilettes",
    links: [
      { to: "e1-toilettes", yaw: 0, pitch: -15 },
      // Out into the corridor, by the bin (the short end at yaw ≈ 125 was
      // not photographed: no arrow there).
      { to: "e1-couloir-toilettes", yaw: -170, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "e1-toilettes",
    name: "Toilettes",
    panorama: "e1-toilettes",
    links: [
      { to: "e1-entree-toilettes", yaw: -49, pitch: -15 },
      { to: "e1-toilettes-cabine", yaw: 51, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "e1-toilettes-cabine",
    name: "Toilettes, cabine",
    panorama: "e1-toilettes-cabine",
    links: [{ to: "e1-toilettes", yaw: -80, pitch: -15 }],
    markers: [],
  },
  {
    id: "e1-fond-couloir",
    name: "Fond du couloir, 1er étage",
    panorama: "e1-fond-couloir",
    links: [
      { to: "e1-couloir-105", yaw: -89, pitch: -10 },
      { to: "rdc-couloir-escalier", yaw: 3, pitch: -20 },
    ],
    markers: [],
  },
  {
    // In front of the "Accès rez-de-chaussée" doors (main staircase).
    id: "e1-couloir-toilettes",
    name: "Couloir du 1er étage",
    panorama: "e1-couloir-toilettes",
    links: [
      // Arrows sit on a ring by direction: kept ≥ 45° apart (PSV
      // linkOverlapAngle), or one turns transparent.
      { to: "e1-palier-escalier", yaw: 35, pitch: -15 },
      { to: "e1-entree-toilettes", yaw: -68, pitch: -15 },
      { to: "e1-salle-102", yaw: -20, pitch: -15 }, // the open door
      { to: "e1-couloir-105", yaw: 180, pitch: -10 },
    ],
    markers: [],
  },
  {
    id: "e1-couloir-105",
    name: "Couloir, salle 105",
    panorama: "e1-couloir-105",
    links: [
      { to: "e1-couloir-toilettes", yaw: 0, pitch: -10 },
      { to: "e1-porte-105", yaw: 90, pitch: -20 },
      // The end, with the "Sous-station" door and the second staircase.
      {
        to: "e1-fond-couloir",
        yaw: 175,
        pitch: -10,
        arrival: { yaw: 0, pitch: 0 }, // facing the staircase door
      },
    ],
    markers: [],
  },
  {
    id: "e1-salle-105",
    name: "Salle 105",
    panorama: "e1-salle-105",
    links: [{ to: "e1-porte-105", yaw: 149, pitch: -15 }],
    markers: [],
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
  z.strictObject({
    type: z.literal("minigame"),
    minigameId: z.enum(MINIGAME_IDS),
  }),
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
  links: z.array(
    z.strictObject({
      to: z.string(),
      ...angle,
      arrival: z.strictObject(angle).optional(),
    }),
  ),
  placedObjects: z
    .array(
      z.strictObject({
        objectId: z.enum(OBJECT_IDS),
        label: z.string().min(1),
        yaw: angle.yaw,
        // Below the horizon: the distance comes from cameraHeight / tan(-pitch).
        pitch: z.number().min(-89).max(-1),
        cameraHeight: z.number().positive().max(5),
        rotation: z.number().optional(),
        scale: z.number().positive().optional(),
        surfaceRadius: z.number().positive().max(5).optional(),
      }),
    )
    .optional(),
  lights: z
    .array(
      z.strictObject({
        ...angle,
        // Above the horizon: the position comes from height / tan(pitch).
        pitch: z.number().min(1).max(90),
        height: z.number().positive().max(20),
        intensity: z.number().positive().max(5),
        size: z.number().positive().max(5).optional(),
        color: z
          .string()
          .regex(/^#[0-9a-f]{6}$/i)
          .optional(),
      }),
    )
    .optional(),
  markers: z.array(
    z.strictObject({
      id: z.string().regex(/^[a-z0-9-]+$/),
      label: z.string().min(1),
      icon: z.enum(["inspect", "puzzle", "pickup", "info"]).optional(),
      visibleWhen: conditionSchema.optional(),
      screen: z
        .strictObject({
          image: z.string().min(1),
          corners: z.array(z.strictObject(angle)).length(4),
        })
        .optional(),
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
