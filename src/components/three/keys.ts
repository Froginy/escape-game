import {
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  Shape,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  disposeTree,
  MaterialSet,
  type PanoObject,
} from "../viewer/pano-objects/shared";

/*
 * Fatima's office keys: two flat keys and a leather fob on a split ring,
 * lying flat (origin on the surface, ring at the origin). Modelled in code,
 * shared by the coffee machine (in the cup) and the flight to the inventory.
 */

/** Outline of a flat key, head (with its hole) at the origin, blade toward +x. */
function keyShape(length: number, teeth: number[]): Shape {
  const shape = new Shape();
  const r = 0.012;
  shape.absarc(0, 0, r, Math.PI * 0.18, Math.PI * 1.82, false);
  const half = 0.0042;
  shape.lineTo(r * 0.98, -half);
  // Teeth along the bottom edge, then the tip and the straight top edge.
  const step = (length - r - 0.006) / teeth.length;
  let x = r;
  for (const depth of teeth) {
    shape.lineTo(x + step * 0.35, -half - depth);
    shape.lineTo(x + step * 0.65, -half - depth);
    x += step;
    shape.lineTo(x, -half);
  }
  shape.lineTo(length - 0.002, -half);
  shape.lineTo(length, 0);
  shape.lineTo(length - 0.002, half);
  shape.lineTo(r * 0.98, half);
  const hole = new Path();
  hole.absarc(-0.003, 0, 0.0035, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return shape;
}

export function createKeys(): PanoObject {
  const materials = new MaterialSet();
  const brass = materials.create({
    color: "#c9a24a",
    roughness: 0.28,
    metalness: 1,
  });
  const steel = materials.create({
    color: "#c3c6cc",
    roughness: 0.22,
    metalness: 1,
  });
  const leather = materials.create({ color: "#5a2b1d", roughness: 0.6 });

  const root = new Group();
  root.name = "cles";

  const thickness = 0.0018;
  const extrude = (shape: Shape) => {
    const geometry = new ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.0003,
      bevelSize: 0.0003,
      bevelSegments: 1,
      curveSegments: 20,
    });
    // Flat on the surface: the shape's plane (xy) becomes the floor (xz).
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  };

  // Split ring
  const ring = new Mesh(new TorusGeometry(0.011, 0.0011, 8, 32), steel);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.0016;
  root.add(ring);

  // Brass key: its hole on the ring, blade fanning out.
  const brassKey = new Mesh(
    extrude(keyShape(0.058, [0.0018, 0.0032, 0.0012, 0.0026, 0.0016])),
    brass,
  );
  brassKey.position.set(0.0112, 0.0005, 0);
  brassKey.rotation.y = 0.35;
  root.add(brassKey);

  // Steel key, shorter, the other way.
  const steelKey = new Mesh(
    extrude(keyShape(0.05, [0.0026, 0.0012, 0.0028, 0.0014])),
    steel,
  );
  steelKey.position.set(-0.0004, 0.0032, 0.0108);
  steelKey.rotation.y = -Math.PI / 2 + 0.5;
  root.add(steelKey);

  // Leather fob with its metal clasp
  const fob = new Mesh(
    new RoundedBoxGeometry(0.018, 0.003, 0.04, 2, 0.0014),
    leather,
  );
  fob.position.set(-0.014, 0.0015, -0.026);
  fob.rotation.y = 0.5;
  root.add(fob);
  const clasp = new Mesh(new TorusGeometry(0.004, 0.0009, 6, 16), steel);
  clasp.rotation.x = -Math.PI / 2;
  clasp.position.set(-0.0055, 0.0018, -0.0095);
  root.add(clasp);

  root.traverse((node) => {
    node.castShadow = true;
    node.receiveShadow = true;
  });

  return {
    root,
    update() {},
    setHovered(hovered) {
      materials.setHovered(hovered, "#3a3320");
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
