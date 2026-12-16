import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  createContactShadow,
  disposeTree,
  grainTexture,
  MaterialSet,
  type PanoObject,
} from "./shared";

/*
 * Entry-level Canon DSLR with its 18-55 kit lens, standing on its base, as on
 * the studio table: body 12.9 × 10.1 × 7.8 cm. Back (screen) toward +z, i.e.
 * toward the camera of the panorama at rotation 0; lens toward −z.
 * x goes right seen from the back, where the grip is.
 * Meters, base center at the origin.
 */
const BODY_W = 0.129;
const BODY_H = 0.078;
const BODY_D = 0.046;
const LENS_R = 0.034;
const LENS_Y = 0.047;

/** Ridges of the rubber zoom and focus rings. */
function ridgesTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 4;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    for (let x = 0; x < 256; x += 4) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(x, 0, 2, 4);
      ctx.fillStyle = "#333";
      ctx.fillRect(x + 2, 0, 2, 4);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.repeat.set(4, 1);
  return texture;
}

/** Live view on the screen: the cone on its table, as on the real one. */
function liveViewTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, "#5f6b78");
    sky.addColorStop(0.55, "#8d97a1");
    sky.addColorStop(0.56, "#d8dde2");
    sky.addColorStop(1, "#b9c0c7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 192, 128);
    ctx.fillStyle = "#e8502e";
    ctx.beginPath();
    ctx.moveTo(96, 14);
    ctx.lineTo(120, 104);
    ctx.lineTo(72, 104);
    ctx.fill();
    ctx.fillStyle = "#f1eee8";
    ctx.fillRect(82, 52, 28, 12);
    ctx.fillRect(77, 76, 38, 12);
    ctx.fillStyle = "#101010";
    ctx.fillRect(0, 0, 192, 12);
    ctx.fillRect(0, 116, 192, 12);
  }
  // No color space: PSV outputs pixels untouched (see shared.ts).
  return new CanvasTexture(canvas);
}

/** White "Canon" lettering on the front of the prism. */
function logoTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f2f2f2";
    ctx.font = "italic bold 46px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Canon", 128, 34);
  }
  // No color space: PSV outputs pixels untouched (see shared.ts).
  return new CanvasTexture(canvas);
}

export function createCanon(): PanoObject {
  const materials = new MaterialSet();
  const grain = grainTexture();
  const ridges = ridgesTexture();
  const plastic = materials.create({
    color: "#070707",
    roughness: 0.42,
    metalness: 0,
    bumpMap: grain,
    bumpScale: 0.4,
  });
  const leather = materials.create({
    color: "#050505",
    roughness: 0.7,
    bumpMap: grain,
    bumpScale: 1.4,
  });
  const rubber = materials.create({
    color: "#060606",
    roughness: 0.8,
    bumpMap: ridges,
    bumpScale: 2,
  });
  const satin = materials.create({ color: "#0b0b0b", roughness: 0.32 });
  const metal = materials.create(
    { color: "#c9cbcf", metalness: 1, roughness: 0.28 },
    { highlight: false },
  );
  const glass = materials.create(
    { color: "#05070a", metalness: 0.2, roughness: 0.04 },
    { highlight: false },
  );
  const buttons = materials.create({ color: "#151515", roughness: 0.4 });
  const screenTexture = liveViewTexture();
  const screen = new MeshBasicMaterial({ map: screenTexture });
  const logoMap = logoTexture();
  const logo = new MeshBasicMaterial({
    map: logoMap,
    transparent: true,
    depthWrite: false,
  });

  const root = new Group();
  root.name = "appareil-photo";
  const mesh = (
    geometry: ConstructorParameters<typeof Mesh>[0],
    material: Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  };
  const rounded = (w: number, h: number, d: number, r: number) =>
    new RoundedBoxGeometry(w, h, d, 3, r);

  // Body, grip on the right (seen from the back), deeper than the body.
  mesh(rounded(BODY_W, BODY_H, BODY_D, 0.009), plastic, 0, BODY_H / 2, 0);
  mesh(
    rounded(0.034, BODY_H + 0.004, 0.072, 0.013),
    leather,
    BODY_W / 2 - 0.016,
    (BODY_H + 0.004) / 2,
    -0.011,
  );
  // Leatherette band around the lens mount (front)
  mesh(rounded(0.09, 0.062, 0.006, 0.003), leather, -0.006, 0.042, -0.024);

  // Prism hump, eyepiece, hot shoe
  const hump = mesh(
    new CylinderGeometry(0.019, 0.034, 0.026, 4, 1),
    plastic,
    -0.006,
    BODY_H + 0.011,
    -0.003,
  );
  hump.rotation.y = Math.PI / 4;
  hump.scale.set(1.25, 1, 0.75);
  mesh(rounded(0.03, 0.022, 0.012, 0.004), rubber, -0.006, 0.083, 0.026);
  mesh(
    rounded(0.02, 0.003, 0.018, 0.001),
    metal,
    -0.006,
    BODY_H + 0.025,
    -0.004,
  );

  // Mode dial and shutter button (top right), power switch
  const dial = mesh(
    new CylinderGeometry(0.0135, 0.0135, 0.009, 28),
    rubber,
    0.036,
    BODY_H + 0.004,
    0.004,
  );
  dial.rotation.y = 0.4;
  mesh(
    new CylinderGeometry(0.006, 0.0065, 0.004, 20),
    satin,
    0.05,
    BODY_H + 0.005,
    -0.03,
  );
  mesh(
    new TorusGeometry(0.0072, 0.0012, 8, 24),
    metal,
    0.05,
    BODY_H + 0.004,
    -0.03,
  ).rotation.x = Math.PI / 2;

  // Back: screen (3") under glass, buttons on its right
  mesh(
    rounded(0.076, 0.052, 0.004, 0.002),
    glass,
    -0.014,
    0.039,
    BODY_D / 2 + 0.001,
  );
  mesh(
    new PlaneGeometry(0.068, 0.045),
    screen,
    -0.014,
    0.039,
    BODY_D / 2 + 0.0032,
  );
  const pad = mesh(
    new CylinderGeometry(0.009, 0.009, 0.003, 28),
    buttons,
    0.04,
    0.034,
    BODY_D / 2 + 0.0015,
  );
  pad.rotation.x = Math.PI / 2;
  for (const [x, y] of [
    [0.04, 0.058],
    [0.052, 0.058],
    [0.04, 0.012],
    [0.052, 0.012],
  ]) {
    const button = mesh(
      new CylinderGeometry(0.0032, 0.0032, 0.003, 16),
      buttons,
      x,
      y,
      BODY_D / 2 + 0.0015,
    );
    button.rotation.x = Math.PI / 2;
  }

  // Lens: metal mount, barrel, rubber zoom ring, focus ring, front glass
  const lens = new Group();
  lens.position.set(-0.006, LENS_Y, -BODY_D / 2);
  lens.rotation.x = Math.PI / 2;
  root.add(lens);
  const ring = (
    radius: number,
    length: number,
    at: number,
    material: Material,
  ) => {
    const part = new Mesh(
      new CylinderGeometry(radius, radius, length, 48),
      material,
    );
    // Cylinder axis is y; the group turns it to −z, so +y here goes forward.
    part.position.y = -(at + length / 2);
    lens.add(part);
    return part;
  };
  ring(0.029, 0.004, 0, metal);
  ring(0.031, 0.014, 0.004, satin);
  ring(LENS_R, 0.03, 0.018, rubber);
  ring(0.0325, 0.008, 0.048, satin);
  ring(LENS_R - 0.001, 0.012, 0.056, rubber);
  ring(0.0315, 0.004, 0.068, satin);
  const front = new Mesh(new CylinderGeometry(0.024, 0.024, 0.001, 48), glass);
  front.position.y = -0.0715;
  lens.add(front);

  // Logo on the front of the prism
  const lettering = new Mesh(new PlaneGeometry(0.036, 0.009), logo);
  lettering.position.set(-0.006, BODY_H + 0.007, -0.0175);
  lettering.rotation.set(-0.35, Math.PI, 0);
  root.add(lettering);

  // Strap lugs
  for (const side of [-1, 1]) {
    mesh(
      new TorusGeometry(0.0045, 0.0013, 8, 16),
      metal,
      side * (BODY_W / 2 + 0.002),
      BODY_H - 0.01,
      0,
    ).rotation.y = Math.PI / 2;
  }

  root.traverse((node) => {
    node.castShadow = node !== lettering;
    node.receiveShadow = true;
  });
  root.add(createContactShadow(BODY_W, 0.08, 0.025, 0.7));

  return {
    root,
    update() {},
    setHovered(hovered) {
      materials.setHovered(hovered, "#2a2016");
    },
    setEnvMap(texture) {
      materials.setEnvMap(texture);
    },
    dispose() {
      disposeTree(root);
      materials.dispose();
      grain.dispose();
      ridges.dispose();
      screenTexture.dispose();
      logoMap.dispose();
      screen.dispose();
      logo.dispose();
    },
  };
}
