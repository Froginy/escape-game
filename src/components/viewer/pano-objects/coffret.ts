import { BoxGeometry, Group, Mesh, SphereGeometry } from "three";
import { applyWoodUVs, getWoodTextures } from "@/components/three/wood";
import {
  createContactShadow,
  disposeTree,
  MaterialSet,
  type PanoObject,
} from "./shared";

/*
 * Exterior of the wooden box as seen in the room panorama: same dimensions and
 * wood textures (three/wood.ts) as the inspection model
 * (inspect/models/Coffret.tsx), without the inner parts only visible up close.
 * With a Blender model, both would load the same .glb instead.
 * Lights and cast shadows come from the scene (index.ts), not from here.
 */
const BRASS = "#d4a017";
const T = 0.02;
const DRAWER_TRAVEL = 0.26;

export function createCoffret(): PanoObject {
  const materials = new MaterialSet();
  const wood = materials.create({
    ...getWoodTextures("medium"),
    roughness: 0.75,
    bumpScale: 0.6,
  });
  const woodDark = materials.create({
    ...getWoodTextures("dark"),
    roughness: 0.95,
  });
  const brass = materials.create(
    { color: BRASS, metalness: 1, roughness: 0.3 },
    { highlight: false },
  );
  const cavity = materials.create(
    { color: "#120b05", roughness: 1 },
    { highlight: false },
  );

  let seed = 0;
  const box = (
    size: [number, number, number],
    position: [number, number, number],
    material: typeof wood,
  ) => {
    const geometry = new BoxGeometry(...size);
    applyWoodUVs(geometry, { seed: seed++ });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    return mesh;
  };

  const root = new Group();
  root.name = "coffret";

  // Body: closed shell, the drawer opening (y ∈ [0.02, 0.18]) left in front.
  // Boards do not overlap: coplanar faces would flicker (z-fighting).
  root.add(
    box([0.6, T, 0.4], [0, T / 2, 0], wood),
    box([0.6, T, 0.4], [0, 0.35 - T / 2, 0], wood),
    box([T, 0.35 - 2 * T, 0.4], [-(0.3 - T / 2), 0.175, 0], wood),
    box([T, 0.35 - 2 * T, 0.4], [0.3 - T / 2, 0.175, 0], wood),
    box([0.6 - 2 * T, 0.35 - 2 * T, T], [0, 0.175, -0.2 + T / 2], wood),
    box([0.56, 0.15, T], [0, 0.255, 0.2 - T / 2], wood),
    // Dark inside, seen through the opening when the drawer is out
    box([0.56, 0.16, 0.002], [0, 0.1, -0.17], cavity),
  );

  const drawer = new Group();
  drawer.name = "tiroir";
  drawer.add(
    box([0.54, 0.01, 0.37], [0, 0.005, 0.005], woodDark),
    box([0.01, 0.105, 0.37], [-0.265, 0.0625, 0.005], woodDark),
    box([0.01, 0.105, 0.37], [0.265, 0.0625, 0.005], woodDark),
    box([0.52, 0.105, 0.01], [0, 0.0625, -0.175], woodDark),
    box([0.555, 0.155, T], [0, 0.078, 0.19], wood),
  );
  const knob = new Mesh(new SphereGeometry(0.016, 24, 16), brass);
  knob.position.set(0, 0.078, 0.212);
  drawer.add(knob);
  root.add(drawer);

  root.traverse((node) => {
    node.castShadow = true;
    node.receiveShadow = true;
  });

  // Ambient occlusion right at the base (the cast shadows do not darken the
  // contact line enough on their own). Added after the traverse: no shadow.
  root.add(createContactShadow(0.6, 0.4, 0.05, 0.75));

  return {
    root,
    update(state) {
      const open = state.flags.includes("tiroir-ouvert");
      drawer.position.set(0, T, open ? DRAWER_TRAVEL : 0);
    },
    setHovered(hovered) {
      materials.setHovered(hovered, "#3a2410");
    },
    setEnvMap(texture) {
      materials.setEnvMap(texture);
    },
    dispose() {
      disposeTree(root);
      materials.dispose();
    },
  };
}
