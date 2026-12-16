import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { photoUrl } from "@/game/assets";
import {
  createContactShadow,
  disposeTree,
  MaterialSet,
  type PanoObject,
} from "./shared";

/*
 * Small office safe of Fatima's office, with a digital keypad: steel shell
 * open at the front, door hinged on the left. Opens with the
 * "coffre-ouvert" flag; F. Atmania's badge lies inside until picked up.
 * Meters, base center at the origin, front facing +z.
 */
const W = 0.38;
const H = 0.32;
const D = 0.34;
const WALL = 0.022;
const DOOR_T = 0.034;
/** Door swing once open (around its hinge, toward the viewer) */
const OPEN_ANGLE = -1.95;

/** "- - - - - -" on the keypad's little screen, or "OPEN" once solved. */
function lcdTexture(text: string, color: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 40;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0b1a0d";
    ctx.fillRect(0, 0, 128, 40);
    ctx.fillStyle = color;
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 21);
  }
  // No color space: PSV outputs linear, the canvas pixels must pass as is.
  return new CanvasTexture(canvas);
}

export function createCoffre(): PanoObject {
  const materials = new MaterialSet();
  const steel = materials.create({
    color: "#2a2d30",
    metalness: 0.55,
    roughness: 0.42,
  });
  const inside = materials.create(
    { color: "#141516", roughness: 0.9 },
    { highlight: false },
  );
  const plastic = materials.create({ color: "#0c0c0d", roughness: 0.5 });
  const keyMat = materials.create({ color: "#9a9ea3", roughness: 0.35 });
  const chrome = materials.create(
    { color: "#d9dde2", metalness: 1, roughness: 0.22 },
    { highlight: false },
  );
  const card = materials.create(
    { color: "#f2f2ee", roughness: 0.4 },
    { highlight: false },
  );
  // The staff card (photo "badge", face covered by optimize:photos).
  const cardFace = new TextureLoader().load(photoUrl("badge"));
  cardFace.colorSpace = SRGBColorSpace;
  cardFace.anisotropy = 4;
  const cardPrint = materials.create(
    { map: cardFace, roughness: 0.35 },
    { highlight: false },
  );
  const lanyard = materials.create(
    { color: "#9b1d24", roughness: 0.7 },
    { highlight: false },
  );

  const root = new Group();
  root.name = "coffre";
  const box = (
    size: [number, number, number],
    position: [number, number, number],
    material: typeof steel,
    parent: Group = root,
    radius = 0.004,
  ) => {
    const mesh = new Mesh(new RoundedBoxGeometry(...size, 2, radius), material);
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  };

  // Shell, open at the front
  box([W, WALL, D], [0, WALL / 2, 0], steel);
  box([W, WALL, D], [0, H - WALL / 2, 0], steel);
  box([WALL, H, D], [-W / 2 + WALL / 2, H / 2, 0], steel);
  box([WALL, H, D], [W / 2 - WALL / 2, H / 2, 0], steel);
  box([W, H, WALL], [0, H / 2, -D / 2 + WALL / 2], steel);
  // Dark lining on the inner faces, so the inside reads as a cavity
  const innerW = W - 2 * WALL;
  const innerH = H - 2 * WALL;
  const innerD = D - WALL;
  const lining = 0.002;
  const midZ = WALL / 2;
  box(
    [innerW, lining, innerD],
    [0, WALL + lining / 2, midZ],
    inside,
    root,
    0.0005,
  );
  box(
    [innerW, lining, innerD],
    [0, H - WALL - lining / 2, midZ],
    inside,
    root,
    0.0005,
  );
  box(
    [lining, innerH, innerD],
    [-innerW / 2 + lining / 2, H / 2, midZ],
    inside,
    root,
    0.0005,
  );
  box(
    [lining, innerH, innerD],
    [innerW / 2 - lining / 2, H / 2, midZ],
    inside,
    root,
    0.0005,
  );
  box(
    [innerW, innerH, lining],
    [0, H / 2, -D / 2 + WALL + lining / 2],
    inside,
    root,
    0.0005,
  );
  // Small feet
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(
        [0.03, 0.008, 0.03],
        [x * (W / 2 - 0.03), -0.004, z * (D / 2 - 0.03)],
        plastic,
      );
    }
  }

  // Badge inside: the staff card (landscape, 86 × 54 mm) on a red lanyard,
  // lying on the floor of the safe
  const badge = new Group();
  badge.position.set(0.04, WALL + 0.002, 0.02);
  badge.rotation.y = 0.25;
  root.add(badge);
  box([0.086, 0.002, 0.054], [0, 0.001, 0], card, badge, 0.001);
  const print = new Mesh(new PlaneGeometry(0.084, 0.052), cardPrint);
  print.rotation.x = -Math.PI / 2;
  print.position.y = 0.0021;
  badge.add(print);
  box([0.08, 0.003, 0.012], [-0.083, 0.0015, 0], lanyard, badge, 0.001);
  box([0.012, 0.003, 0.08], [-0.127, 0.0015, -0.034], lanyard, badge, 0.001);

  // Door, around its hinge on the left edge
  const door = new Group();
  door.position.set(-W / 2 + 0.006, 0, D / 2 + DOOR_T / 2 - 0.004);
  root.add(door);
  const doorW = W - 0.012;
  const doorH = H - 0.012;
  box([doorW, doorH, DOOR_T], [doorW / 2, H / 2, 0], steel, door, 0.006);
  const front = DOOR_T / 2;

  // Keypad: black panel, little screen, 3 × 4 keys
  const padX = doorW / 2 - 0.06;
  const padY = H / 2 + 0.035;
  box([0.085, 0.13, 0.006], [padX, padY, front + 0.003], plastic, door, 0.004);
  const screen = new MeshBasicMaterial({
    map: lcdTexture("- - - -", "#7dff8a"),
  });
  const lcd = new Mesh(new PlaneGeometry(0.064, 0.02), screen);
  lcd.position.set(padX, padY + 0.044, front + 0.0065);
  door.add(lcd);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      box(
        [0.017, 0.013, 0.005],
        [padX + (col - 1) * 0.022, padY + 0.016 - row * 0.019, front + 0.007],
        keyMat,
        door,
        0.002,
      );
    }
  }

  // Handle: hub and three spokes, right of the keypad
  const handle = new Group();
  handle.position.set(doorW / 2 + 0.085, H / 2 - 0.03, front);
  door.add(handle);
  const hub = new Mesh(new CylinderGeometry(0.016, 0.018, 0.022, 24), chrome);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.011;
  handle.add(hub);
  for (let k = 0; k < 3; k++) {
    const spoke = new Mesh(
      new CylinderGeometry(0.0045, 0.0045, 0.05, 12),
      chrome,
    );
    spoke.position.z = 0.016;
    spoke.rotation.z = (k * 2 * Math.PI) / 3;
    spoke.translateY(0.025);
    handle.add(spoke);
    const knob = new Mesh(new CylinderGeometry(0.007, 0.007, 0.01, 16), chrome);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(
      -Math.sin((k * 2 * Math.PI) / 3) * 0.05,
      Math.cos((k * 2 * Math.PI) / 3) * 0.05,
      0.016,
    );
    handle.add(knob);
  }

  // Hinges on the left edge of the shell
  for (const y of [0.07, H - 0.07]) {
    const hinge = new Mesh(
      new CylinderGeometry(0.007, 0.007, 0.05, 12),
      chrome,
    );
    hinge.position.set(-W / 2 + 0.004, y, D / 2 + 0.006);
    root.add(hinge);
  }

  root.traverse((node) => {
    node.castShadow = true;
    node.receiveShadow = true;
  });
  lcd.castShadow = false;
  root.add(createContactShadow(W, D, 0.04, 0.8));

  let shownOpen: boolean | null = null;
  return {
    root,
    update(state) {
      const open = state.flags.includes("coffre-ouvert");
      door.rotation.y = open ? OPEN_ANGLE : 0;
      badge.visible = open && !state.inventory.includes("badge");
      if (open !== shownOpen) {
        shownOpen = open;
        screen.map?.dispose();
        screen.map = open
          ? lcdTexture("OPEN", "#7dff8a")
          : lcdTexture("- - - -", "#7dff8a");
        screen.needsUpdate = true;
      }
    },
    setHovered(hovered) {
      materials.setHovered(hovered, "#2b2b1a");
    },
    setEnvMap(texture) {
      materials.setEnvMap(texture);
    },
    dispose() {
      disposeTree(root);
      materials.dispose();
      cardFace.dispose();
      screen.map?.dispose();
      screen.dispose();
    },
  };
}
