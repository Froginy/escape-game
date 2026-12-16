import {
  CanvasTexture,
  CatmullRomCurve3,
  Group,
  Mesh,
  PlaneGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  createContactShadow,
  disposeTree,
  MaterialSet,
  type PanoObject,
} from "./shared";

/*
 * Access badge of the studio, forgotten on the sink of the 1st floor toilets:
 * an ID-1 card (5.4 × 8.6 cm) lying flat, its printed face up, a metal clip
 * and a red lanyard lying in its axis. Origin: middle of the card, on the
 * surface; top of the card (clip side) toward -z.
 */

const CARD_W = 0.054;
const CARD_L = 0.086;
const CARD_T = 0.0009;

/** Layer nothing renders nor raycasts: the badge once taken. */
const HIDDEN_LAYER = 31;

/** Printed face of the card (lit, so in sRGB). */
function faceTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 324;
  canvas.height = 516;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const w = canvas.width;
    ctx.fillStyle = "#f6f5f1";
    ctx.fillRect(0, 0, w, canvas.height);
    // Header band, IUT colors
    ctx.fillStyle = "#1d2b45";
    ctx.fillRect(0, 0, w, 120);
    const colors = ["#e4a93a", "#d4553d", "#b2387b", "#3c9c8d", "#7a9a3a"];
    colors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(28, 26 + i * 14, 12, 12);
    });
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 46px system-ui, sans-serif";
    ctx.fillText("IUT", 56, 66);
    ctx.font = "500 24px system-ui, sans-serif";
    ctx.fillText("LENS", 58, 98);
    // Hole of the clip
    ctx.fillStyle = "#c9c6bd";
    ctx.beginPath();
    ctx.roundRect(w / 2 - 34, 140, 68, 16, 8);
    ctx.fill();
    // Title
    ctx.fillStyle = "#1d2b45";
    ctx.textAlign = "center";
    ctx.font = "800 40px system-ui, sans-serif";
    ctx.fillText("ACCÈS", w / 2, 236);
    ctx.fillText("STUDIO", w / 2, 284);
    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillStyle = "#5a6275";
    ctx.fillText("Audiovisuel · MMI", w / 2, 320);
    // Contactless logo
    ctx.strokeStyle = "#1d2b45";
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(w / 2 - 20, 392, 14 + i * 12, -0.7, 0.7);
      ctx.stroke();
    }
    // Barcode
    ctx.fillStyle = "#1d2b45";
    let x = 52;
    for (let i = 0; x < w - 52; i++) {
      const bar = 2 + ((i * 7) % 5);
      ctx.fillRect(x, 448, bar, 40);
      x += bar + 3 + ((i * 3) % 3);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createBadgeStudio(): PanoObject {
  const materials = new MaterialSet();
  const faceMap = faceTexture();
  const plastic = materials.create({ color: "#f2f1ec", roughness: 0.35 });
  const face = materials.create({ map: faceMap, roughness: 0.3 });
  const metal = materials.create({
    color: "#c9ccd2",
    roughness: 0.25,
    metalness: 0.9,
  });
  const strap = materials.create({ color: "#a3242a", roughness: 0.7 });

  const root = new Group();
  root.name = "badge-studio";

  const card = new Mesh(
    new RoundedBoxGeometry(CARD_W, CARD_T, CARD_L, 2, 0.0004),
    plastic,
  );
  card.position.y = CARD_T / 2;
  root.add(card);
  const print = new Mesh(
    new PlaneGeometry(CARD_W - 0.001, CARD_L - 0.001),
    face,
  );
  print.rotation.x = -Math.PI / 2;
  print.position.y = CARD_T + 0.00005;
  root.add(print);

  // Clip: a small metal tab over the hole, and its ring.
  const clip = new Mesh(
    new RoundedBoxGeometry(0.012, 0.0025, 0.016, 2, 0.001),
    metal,
  );
  clip.position.set(0, CARD_T + 0.0012, -CARD_L / 2 - 0.004);
  root.add(clip);

  // Lanyard: a flat red strap from the clip, lying along the rim in the
  // card's axis, with a loose S.
  const points: Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    points.push(
      new Vector3(
        Math.sin(t * Math.PI * 1.6) * 0.008,
        0.0012,
        -CARD_L / 2 - 0.008 - t * 0.075,
      ),
    );
  }
  const lanyard = new Mesh(
    new TubeGeometry(new CatmullRomCurve3(points), 64, 0.0035, 6, false),
    strap,
  );
  lanyard.scale.y = 0.3; // a ribbon, flatter than wide
  root.add(lanyard);

  root.traverse((node) => {
    node.castShadow = true;
    node.receiveShadow = true;
  });
  root.add(createContactShadow(CARD_W, CARD_L, 0.012, 0.75));

  return {
    root,
    update(state) {
      const taken = state.inventory.includes("badge-studio");
      root.traverse((node) => {
        node.layers.set(taken ? HIDDEN_LAYER : 0);
      });
    },
    setHovered(hovered) {
      materials.setHovered(hovered, "#3a3320");
    },
    setEnvMap(texture) {
      materials.setEnvMap(texture);
    },
    dispose() {
      disposeTree(root);
      materials.dispose();
      faceMap.dispose();
    },
  };
}
