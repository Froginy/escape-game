import { z } from "zod";
import { MANIFEST, photoUrl } from "./assets";
import {
  CLUE_IDS,
  type Condition,
  DEVICE_IDS,
  DOCUMENT_IDS,
  FLAGS,
  ITEM_IDS,
  MINIGAME_IDS,
  OBJECT_IDS,
  PANO_MODEL_IDS,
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
 * The game starts in the amphitheatre, in front of the board (START_SCENE_ID),
 * where the notebook lies on the desk. Clues: board of room 105, laptop of
 * room 102, camera of the studio, test paper of room 003 scanned in the break
 * room.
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
    markers: [
      {
        // Hot drinks machine, right of the leaflet rack: its panel works.
        // On its lit picture: the navigation arrows cover the panel.
        id: "machine-cafe",
        yaw: -28.6,
        pitch: -1,
        label: "La machine à café",
        icon: "inspect",
        action: { type: "device", deviceId: "machine-cafe" },
      },
      {
        // The BDE poster of the multimedia corridor, almost edge-on at the
        // end of the corridor: only the plaque.
        id: "affiche-bde-loin",
        yaw: 178.9,
        pitch: -1.2,
        label: "Une affiche, tout au fond",
        hotspot: false,
        screen: {
          image: photoUrl("affiche-bde-mur"),
          corners: [
            { yaw: 178.69, pitch: 0.4 },
            { yaw: 179.07, pitch: 0.15 },
            { yaw: 179.07, pitch: -2.5 },
            { yaw: 178.69, pitch: -2.7 },
          ],
        },
        action: { type: "clue", clueId: "affiche" },
      },
    ],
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
    markers: [
      {
        // Test paper on the small desk in front of the board.
        id: "copie-interro",
        yaw: 54,
        pitch: -15,
        label: "Une copie d'interro",
        icon: "pickup",
        action: { type: "pickup", itemId: "copie-interro" },
      },
    ],
  },
  {
    id: "rdc-hall-toilettes",
    name: "Hall, côté toilettes",
    panorama: "rdc-hall-toilettes",
    links: [
      { to: "rdc-hall", yaw: 5, pitch: -15 },
      { to: "rdc-couloir-multimedia", yaw: -175, pitch: -15 },
    ],
    markers: [
      {
        // The same BDE poster, seen from afar, right of the cork board of
        // the multimedia corridor.
        id: "affiche-bde-loin",
        yaw: 168.3,
        pitch: -2.3,
        label: "Une affiche du BDE, au fond",
        hotspot: false,
        screen: {
          image: photoUrl("affiche-bde-mur"),
          corners: [
            { yaw: 167.4, pitch: 1.9 },
            { yaw: 169.35, pitch: 1.75 },
            { yaw: 169.3, pitch: -6.55 },
            { yaw: 167.35, pitch: -6.3 },
          ],
        },
        action: { type: "clue", clueId: "affiche" },
      },
    ],
  },
  {
    id: "rdc-couloir-multimedia",
    name: "Couloir multimédia",
    panorama: "rdc-couloir-multimedia",
    links: [
      { to: "rdc-hall-toilettes", yaw: 44, pitch: -15 },
      { to: "rdc-couloir-escalier", yaw: -136, pitch: -15 },
      // Door of room 002F (pink frame on the door): arrive facing the room.
      {
        to: "rdc-salle-02f-porte",
        yaw: -35,
        pitch: -15,
        arrival: { yaw: -20, pitch: -5 },
      },
    ],
    markers: [
      {
        // Christmas party poster of the BDE, laid over the real poster next
        // to the cork board.
        id: "affiche-bde",
        yaw: 74.4,
        pitch: -3,
        label: "Une affiche du BDE",
        icon: "inspect",
        screen: {
          image: photoUrl("affiche-bde-mur"),
          corners: [
            { yaw: 72.3, pitch: 3.1 },
            { yaw: 76.5, pitch: 3.4 },
            { yaw: 76.5, pitch: -9.4 },
            { yaw: 72.3, pitch: -9.1 },
          ],
        },
        action: { type: "clue", clueId: "affiche" },
      },
    ],
  },
  {
    // Doorstep of room 002F (TD room of M. Trioux): the corridor behind.
    id: "rdc-salle-02f-porte",
    name: "Salle 002F, entrée",
    panorama: "rdc-salle-02f-porte",
    links: [
      // The camera of the corridor, almost straight across the door.
      { to: "rdc-couloir-multimedia", yaw: -165, pitch: -25 },
      // Into the room: arrive facing the whiteboard (the open door hides
      // its right panel from here).
      {
        to: "rdc-salle-02f",
        yaw: -10,
        pitch: -20,
        arrival: { yaw: 15, pitch: -3 },
      },
    ],
    markers: [],
  },
  {
    id: "rdc-salle-02f",
    name: "Salle 002F",
    panorama: "rdc-salle-02f",
    links: [{ to: "rdc-salle-02f-porte", yaw: 60, pitch: -20 }],
    markers: [
      {
        // M. Trioux's post, projected by the ceiling projector on the right
        // panel of the whiteboard (16:10 margin kept around it).
        id: "post-trioux",
        yaw: -6.3,
        pitch: -4.3,
        label: "Un post projeté au tableau",
        hotspot: false,
        screen: {
          image: photoUrl("post-trioux"),
          corners: [
            { yaw: -30.4, pitch: 11.75 },
            { yaw: 18.45, pitch: 10.9 },
            { yaw: 18.4, pitch: -19.35 },
            { yaw: -30.95, pitch: -18.15 },
          ],
          // Projected light: the whiteboard shows a little through it.
          opacity: 0.9,
        },
        action: { type: "clue", clueId: "trioux" },
      },
    ],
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
      {
        to: "rdc-studio-entree",
        yaw: -33,
        pitch: -15,
        locked: {
          until: { hasItem: "badge-studio" },
          message:
            "La porte du studio est verrouillée. Il faudrait un badge d'accès pour l'ouvrir.",
        },
      },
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
    placedObjects: [
      {
        // Over the real camera of the photo, on the low table by the cone
        // (0.84 m under the lens: from the 50 cm cone, −17.4° to −37.6°).
        model: "appareil-photo",
        label: "L'appareil photo",
        action: { type: "device", deviceId: "appareil-photo" },
        yaw: -14,
        pitch: -39.5,
        cameraHeight: 0.84,
        rotation: -40,
        surfaceRadius: 0.35,
      },
    ],
    lights: [
      { yaw: -111.6, pitch: 42.3, height: 1.3, intensity: 1, size: 0.2 },
      { yaw: 59.4, pitch: 41, height: 1.3, intensity: 1, size: 0.2 },
      { yaw: -62, pitch: 40.5, height: 1.3, intensity: 0.4, size: 0.15 },
      { yaw: 111.6, pitch: 42.8, height: 1.3, intensity: 0.4, size: 0.15 },
    ],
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
    placedObjects: [
      {
        // Badge reader of the exit, on the wall right of the door frame,
        // above the tiles (lighter patch of the wall). Wall ~1 m away (tiles
        // meet the floor at −59°), bottom of the reader 0.42 m under the lens.
        model: "badgeuse",
        label: "Le badgeur de la sortie",
        action: { type: "exit" },
        yaw: 51.5,
        pitch: -23,
        cameraHeight: 0.42,
        rotation: 0,
      },
    ],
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
    markers: [
      {
        // Sticker under the warning sign of the electrical room.
        id: "qr-code",
        // Hotspot just under the sticker, so the code itself stays visible.
        yaw: 23.6,
        pitch: -9.5,
        label: "Un QR code collé sur la porte",
        icon: "inspect",
        screen: {
          image: "/ui/qr-sticker.svg",
          corners: [
            { yaw: 21.7, pitch: -2.2 },
            { yaw: 25.5, pitch: -2.2 },
            { yaw: 25.5, pitch: -6.8 },
            { yaw: 21.7, pitch: -6.8 },
          ],
        },
        action: { type: "device", deviceId: "telephone" },
      },
    ],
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
      {
        to: "rdc-bureau",
        yaw: 8,
        pitch: -15,
        locked: {
          until: { hasItem: "cles-bureau" },
          message:
            "Le bureau de Fatima est fermé à clé. Elle doit bien avoir ses clés quelque part…",
        },
      },
    ],
    markers: [
      {
        // The fake timetable, over the real "BUT1 MMI" sheet of the case.
        id: "emploi-du-temps",
        yaw: 44,
        pitch: -2,
        label: "L'emploi du temps",
        icon: "inspect",
        screen: {
          image: "/ui/edt-mur.svg",
          // Measured on the photo, inside the pins of the real sheet. Its
          // sides are vertical: same yaw at the top and the bottom.
          corners: [
            { yaw: 35.9, pitch: 6.7 },
            { yaw: 51.1, pitch: 9.3 },
            { yaw: 51.1, pitch: -14.6 },
            { yaw: 35.9, pitch: -10.8 },
          ],
        },
        action: { type: "device", deviceId: "emploi-du-temps" },
      },
    ],
  },
  {
    id: "rdc-bureau",
    name: "Bureau",
    panorama: "rdc-bureau",
    links: [
      { to: "rdc-casiers", yaw: -170, pitch: -15 },
      { to: "rdc-bureau-2", yaw: 60, pitch: -15 },
      // The door with the posters opens onto the corridor of the break room.
      { to: "rdc-porte-salle-pause", yaw: 135, pitch: -15 },
    ],
    markers: [],
  },
  {
    id: "rdc-bureau-2",
    // Same room as rdc-bureau, behind Fatima's desk.
    name: "Bureau, au fond",
    panorama: "rdc-bureau-2",
    links: [{ to: "rdc-bureau", yaw: -94, pitch: -15 }],
    markers: [],
    placedObjects: [
      {
        // Fatima's safe, on the wooden table at the back, between the
        // keyboard and the reams of paper. Table top ~0.95 m under the lens.
        model: "coffre",
        label: "Un coffre-fort",
        action: { type: "puzzle", puzzleId: "coffre" },
        yaw: 12,
        pitch: -37,
        cameraHeight: 0.95,
        rotation: 0,
        scale: 0.8,
        surfaceRadius: 0.3,
      },
    ],
    lights: [
      // Ceiling panel almost overhead, then two farther ones.
      { yaw: 85.8, pitch: 77.2, height: 1, intensity: 1, size: 0.6 },
      { yaw: -77.3, pitch: 29, height: 1, intensity: 0.4, size: 0.6 },
      { yaw: 17.9, pitch: 24.9, height: 1, intensity: 0.4, size: 0.6 },
    ],
  },
  {
    id: "rdc-porte-salle-pause",
    name: "Devant la salle de pause",
    panorama: "rdc-porte-salle-pause",
    links: [
      { to: "rdc-casiers", yaw: -160, pitch: -15 },
      { to: "rdc-salle-pause", yaw: 0, pitch: -20 },
      // Door of the office (closed on this photo).
      {
        to: "rdc-bureau",
        yaw: 112,
        pitch: -15,
        locked: {
          until: { hasItem: "cles-bureau" },
          message:
            "Le bureau de Fatima est fermé à clé. Elle doit bien avoir ses clés quelque part…",
        },
      },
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
    // Start of the game: facing the tables, the notebook on the 2nd row.
    defaultView: { yaw: -8, pitch: -26 },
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
    placedObjects: [
      {
        model: "carnet",
        label: "Un carnet de route",
        action: { type: "pickup", itemId: "carnet" },
        // 2nd row of tables, left of the navigation arrows of the start
        // view. Top ~1.05 m under the lens: 0.45 m deep, front edge at
        // −39.7°, back edge at −31.4° (h = 0.45 / (1/tan 31.4° − 1/tan 39.7°)).
        yaw: -28,
        pitch: -35.5,
        cameraHeight: 1.05,
        rotation: 28,
        surfaceRadius: 0.45,
      },
    ],
    // 60 cm ceiling panels (saturated zones of the source photo); the big
    // one on the right is the closest.
    lights: [
      { yaw: 73.2, pitch: 38.5, height: 1.3, intensity: 1, size: 0.6 },
      { yaw: -68.2, pitch: 24.2, height: 1.3, intensity: 0.55, size: 0.6 },
      { yaw: -98.2, pitch: 23.2, height: 1.3, intensity: 0.5, size: 0.6 },
      { yaw: 116.2, pitch: 21.1, height: 1.3, intensity: 0.35, size: 0.6 },
      { yaw: -124.3, pitch: 17.7, height: 1.3, intensity: 0.3, size: 0.6 },
    ],
  },
  {
    id: "rdc-salle-pause",
    name: "Salle de pause",
    panorama: "rdc-salle-pause",
    links: [{ to: "rdc-porte-salle-pause", yaw: 152, pitch: -15 }],
    markers: [
      {
        // The drinks survey of the staff, laid over the real sheet on the
        // table, next to the scanner (far edge = top of the page).
        id: "sondage-cafe",
        yaw: 4.5,
        pitch: -41.5,
        label: "Une feuille sur la table",
        icon: "inspect",
        screen: {
          image: photoUrl("sondage-cafe"),
          corners: [
            { yaw: -3.31, pitch: -37.25 },
            { yaw: 8.21, pitch: -36.64 },
            { yaw: 12.76, pitch: -45.68 },
            { yaw: -2.78, pitch: -46.82 },
          ],
        },
        action: { type: "document", documentId: "sondage-cafe" },
      },
    ],
    placedObjects: [
      {
        model: "scanner",
        label: "Un scanner",
        action: { type: "device", deviceId: "scanner" },
        // Far half of the table, 0.83 m under the lens.
        yaw: 8,
        pitch: -29,
        cameraHeight: 0.83,
        rotation: 0,
        surfaceRadius: 0.45,
      },
    ],
    lights: [
      // Large ceiling panel, then a downlight and the window.
      { yaw: -90, pitch: 72, height: 1.1, intensity: 1, size: 1.2 },
      { yaw: -40, pitch: 36, height: 1.1, intensity: 0.4, size: 0.15 },
      {
        yaw: -9,
        pitch: 2,
        height: 0.1,
        intensity: 0.3,
        size: 1,
        color: "#dfe8ff",
      },
    ],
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
    placedObjects: [
      {
        model: "badge-studio",
        label: "Un badge oublié",
        action: { type: "pickup", itemId: "badge-studio" },
        // Back rim of the corner sink, right of the tap. Sink top ~0.65 m
        // under the lens: 0.35 m from the corner to the front edge, seen at
        // −36.7° and −51.1°.
        yaw: -2,
        pitch: -39.4,
        cameraHeight: 0.65,
        rotation: 55,
        surfaceRadius: 0.25,
      },
    ],
    lights: [
      // Round ceiling lamp, toward the toilet bowl.
      { yaw: 66, pitch: 68, height: 1.1, intensity: 1, size: 0.4 },
    ],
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
    markers: [
      {
        // Red "3 batteries", underlined, low on the left of the board.
        id: "tableau-batteries",
        yaw: 1,
        pitch: -4,
        label: "Quelque chose est souligné au tableau",
        icon: "inspect",
        action: { type: "clue", clueId: "batteries" },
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
  z.strictObject({
    type: z.literal("minigame"),
    minigameId: z.enum(MINIGAME_IDS),
  }),
  z.strictObject({ type: z.literal("pickup"), itemId: z.enum(ITEM_IDS) }),
  z.strictObject({ type: z.literal("message"), text: z.string().min(1) }),
  z.strictObject({ type: z.literal("clue"), clueId: z.enum(CLUE_IDS) }),
  z.strictObject({ type: z.literal("device"), deviceId: z.enum(DEVICE_IDS) }),
  z.strictObject({
    type: z.literal("document"),
    documentId: z.enum(DOCUMENT_IDS),
  }),
  z.strictObject({ type: z.literal("exit") }),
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
      locked: z
        .strictObject({ until: conditionSchema, message: z.string().min(1) })
        .optional(),
    }),
  ),
  placedObjects: z
    .array(
      z.strictObject({
        model: z.enum(PANO_MODEL_IDS),
        label: z.string().min(1),
        action: actionSchema,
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
          opacity: z.number().gt(0).max(1).optional(),
        })
        .optional(),
      hotspot: z.literal(false).optional(),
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
export const START_SCENE_ID = "rdc-amphi-tableau";
if (!SCENES_BY_ID.has(START_SCENE_ID)) {
  throw new Error(`Scène de départ inconnue : ${START_SCENE_ID}`);
}

export function getScene(id: string): SceneConfig {
  const scene = SCENES_BY_ID.get(id);
  if (!scene) throw new Error(`Scène inconnue : ${id}`);
  return scene;
}
