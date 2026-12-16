import { CylinderGeometry, Group, Mesh, MeshBasicMaterial } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { disposeTree, MaterialSet, type PanoObject } from "./shared";

/*
 * Badge reader of the exit, screwed on the wall next to the glass door: a
 * small black case, a darker reading pad and a light bar (cyan while
 * waiting, green once the badge is accepted, flag "sortie").
 * Origin: middle of its bottom edge, against the wall; front toward +z.
 */

const W = 0.052;
const H = 0.092;
const D = 0.02;
const IDLE = "#3fe6d0";
const OPEN = "#4dff6e";

export function createBadgeuse(): PanoObject {
  const materials = new MaterialSet();
  const body = materials.create({ color: "#111214", roughness: 0.45 });
  const pad = materials.create({ color: "#1d1f22", roughness: 0.25 });
  const screw = materials.create(
    { color: "#8d9196", metalness: 1, roughness: 0.3 },
    { highlight: false },
  );
  const light = new MeshBasicMaterial({ color: IDLE });

  const root = new Group();
  const caseMesh = new Mesh(new RoundedBoxGeometry(W, H, D, 3, 0.006), body);
  caseMesh.position.set(0, H / 2, D / 2);
  root.add(caseMesh);

  const padMesh = new Mesh(
    new RoundedBoxGeometry(W * 0.62, H * 0.42, 0.003, 2, 0.003),
    pad,
  );
  padMesh.position.set(0, H * 0.52, D + 0.0008);
  root.add(padMesh);

  const bar = new Mesh(
    new RoundedBoxGeometry(0.0032, 0.014, 0.002, 2, 0.001),
    light,
  );
  bar.position.set(0, H * 0.52, D + 0.0024);
  root.add(bar);

  for (const y of [H - 0.009, 0.009]) {
    const head = new Mesh(
      new CylinderGeometry(0.0022, 0.0022, 0.0012, 12),
      screw,
    );
    head.rotation.x = Math.PI / 2;
    head.position.set(0, y, D + 0.0004);
    root.add(head);
  }

  return {
    root,
    update(state) {
      light.color.set(state.flags.includes("sortie") ? OPEN : IDLE);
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
    },
  };
}
