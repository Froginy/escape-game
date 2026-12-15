import { Group, Mesh } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  createContactShadow,
  disposeTree,
  grainTexture,
  MaterialSet,
  type PanoObject,
} from "./shared";

/*
 * The player's road book lying closed on the amphitheatre desk: green
 * leather cover, cream page block, red elastic band. A5, 15 × 21 × 1.6 cm.
 * Gone from the desk once picked up. Meters, base center at the origin.
 */
const W = 0.15;
const D = 0.21;
const H = 0.016;
const COVER = 0.0025;

/** Layer nothing renders nor raycasts: the notebook once taken. */
const HIDDEN_LAYER = 31;

export function createCarnet(): PanoObject {
  const materials = new MaterialSet();
  const grain = grainTexture(10);
  // Dark: the panorama's environment light already lifts it a lot.
  const leather = materials.create({
    color: "#07160f",
    roughness: 0.55,
    bumpMap: grain,
    bumpScale: 1.2,
  });
  const pages = materials.create({ color: "#cfc5ab", roughness: 0.9 });
  const band = materials.create({ color: "#6e1712", roughness: 0.45 });

  const root = new Group();
  root.name = "carnet";
  const add = (
    size: [number, number, number],
    position: [number, number, number],
    material: typeof leather,
    radius: number,
  ) => {
    const mesh = new Mesh(new RoundedBoxGeometry(...size, 2, radius), material);
    mesh.position.set(...position);
    root.add(mesh);
    return mesh;
  };
  add([W, COVER, D], [0, COVER / 2, 0], leather, 0.001);
  add([W - 0.006, H - 2 * COVER, D - 0.008], [-0.002, H / 2, 0], pages, 0.0008);
  add([W, COVER, D], [0, H - COVER / 2, 0], leather, 0.001);
  // Spine on the left
  add([0.006, H, D], [-W / 2 + 0.002, H / 2, 0], leather, 0.002);
  // Elastic band around the right part
  add([0.007, H + 0.002, D + 0.002], [W / 2 - 0.022, H / 2, 0], band, 0.001);

  root.traverse((node) => {
    node.castShadow = true;
    node.receiveShadow = true;
  });
  // Mostly what grounds a flat object: the ceiling panels are 2 m above,
  // their cast shadows stay short.
  root.add(createContactShadow(W, D, 0.025, 0.9));

  return {
    root,
    update(state) {
      const taken = state.inventory.includes("carnet");
      root.traverse((node) => {
        node.layers.set(taken ? HIDDEN_LAYER : 0);
      });
    },
    setHovered(hovered) {
      materials.setHovered(hovered, "#2f2414");
    },
    setEnvMap(texture) {
      materials.setEnvMap(texture);
    },
    dispose() {
      disposeTree(root);
      materials.dispose();
      grain.dispose();
    },
  };
}
