import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  createContactShadow,
  disposeTree,
  MaterialSet,
  type PanoObject,
} from "./shared";

/*
 * A4 flatbed scanner, lid closed: light grey body, black lid, control panel
 * in front (toward +z, the camera at rotation 0). 27 × 4.5 × 38 cm.
 * Meters, base center at the origin.
 */
const W = 0.27;
const D = 0.38;
const BASE_H = 0.036;
const LID_H = 0.011;

/** Brand-free label of the panel: a few printed pictograms. */
function panelTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#c9ccd0";
    ctx.fillRect(0, 0, 256, 32);
    ctx.fillStyle = "#4a4f55";
    ctx.font = "bold 13px sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText("SCAN", 12, 16);
    ctx.fillText("COPY", 70, 16);
    ctx.fillText("PDF", 130, 16);
  }
  // No color space: PSV outputs pixels untouched (see shared.ts).
  return new CanvasTexture(canvas);
}

export function createScanner(): PanoObject {
  const materials = new MaterialSet();
  const body = materials.create({ color: "#c7cacf", roughness: 0.42 });
  const lid = materials.create({
    color: "#17181a",
    roughness: 0.22,
    metalness: 0.05,
  });
  const trim = materials.create({ color: "#2b2d30", roughness: 0.5 });
  const keys = materials.create({ color: "#5b6066", roughness: 0.35 });
  const labelMap = panelTexture();
  const label = new MeshBasicMaterial({ map: labelMap });
  const led = new MeshBasicMaterial({ color: "#5dff8a" });

  const root = new Group();
  root.name = "scanner";

  const base = new Mesh(new RoundedBoxGeometry(W, BASE_H, D, 3, 0.008), body);
  base.position.y = BASE_H / 2;
  root.add(base);

  // Lid, a bit smaller than the body, with a dark seam under it.
  const seam = new Mesh(
    new RoundedBoxGeometry(W - 0.01, 0.003, D - 0.03, 2, 0.001),
    trim,
  );
  seam.position.set(0, BASE_H + 0.0015, -0.012);
  root.add(seam);
  const cover = new Mesh(
    new RoundedBoxGeometry(W - 0.006, LID_H, D - 0.026, 3, 0.004),
    lid,
  );
  cover.position.set(0, BASE_H + 0.003 + LID_H / 2, -0.012);
  root.add(cover);
  // Hinges at the back
  for (const side of [-1, 1]) {
    const hinge = new Mesh(
      new RoundedBoxGeometry(0.03, 0.016, 0.012, 2, 0.003),
      trim,
    );
    hinge.position.set(side * 0.08, BASE_H + 0.006, -D / 2 + 0.004);
    root.add(hinge);
  }

  // Control panel strip in front of the lid: label, keys, power light.
  const panel = new Mesh(new PlaneGeometry(0.16, 0.02), label);
  panel.rotation.x = -Math.PI / 2;
  panel.position.set(-0.03, BASE_H + 0.0008, D / 2 - 0.012);
  root.add(panel);
  for (const x of [-0.088, -0.059, -0.032]) {
    const key = new Mesh(new CylinderGeometry(0.0045, 0.0045, 0.003, 20), keys);
    key.position.set(x, BASE_H + 0.0015, D / 2 - 0.004);
    root.add(key);
  }
  const power = new Mesh(new CylinderGeometry(0.0028, 0.0028, 0.002, 16), led);
  power.position.set(0.1, BASE_H + 0.001, D / 2 - 0.01);
  root.add(power);

  // Feet hide in the contact shadow; the body casts the shadows.
  root.traverse((node) => {
    node.castShadow = node !== panel && node !== power;
    node.receiveShadow = true;
  });
  root.add(createContactShadow(W, D, 0.03, 0.7));

  return {
    root,
    update() {},
    setHovered(hovered) {
      materials.setHovered(hovered, "#1e2a24");
    },
    setEnvMap(texture) {
      materials.setEnvMap(texture);
    },
    dispose() {
      disposeTree(root);
      materials.dispose();
      labelMap.dispose();
      label.dispose();
      led.dispose();
    },
  };
}
