"use client";

/*
 * MacBook Air 13" built in code (no model to download). Units: 1 = 10 cm,
 * origin at the middle of the base's bottom, +z towards the user, y up.
 * Real dimensions: 30.41 × 21.5 cm, 1.13 cm thick (base + lid).
 * The lid turns around the hinge (`lidRef.rotation.x`, 0 = closed).
 */
import { forwardRef, useMemo } from "react";
import {
  type BufferGeometry,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  type Group,
  MeshPhysicalMaterial,
  Shape,
} from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { APPLE_PATH } from "./icons";

export const WIDTH = 3.041;
export const DEPTH = 2.15;
export const BASE_H = 0.072;
export const LID_T = 0.041;
/** Hinge axis, this far in front of the back edge. */
const HINGE_INSET = 0.035;
/** Axis the lid turns around (y, z in the laptop's frame). */
export const HINGE = { y: BASE_H + 0.004, z: -DEPTH / 2 + HINGE_INSET };
/** Display (13.6", 2560 × 1664) inside the lid, `top` = top bezel. */
export const DISPLAY = { width: 2.896, height: 1.883, top: 0.07 };
/**
 * Display edges in the lid's frame (the group turning around the hinge):
 * z of its top and bottom edges, y of its surface (inner face of the lid).
 */
export const DISPLAY_FRAME = {
  top: DEPTH - HINGE_INSET - DISPLAY.top,
  bottom: DEPTH - HINGE_INSET - DISPLAY.top - DISPLAY.height,
  y: -0.0014,
};
const CORNER = 0.17; // plan radius of the body
const EDGE = 0.014; // rounding of the edges

/** Midnight: a very dark blue, anodized and finely brushed. */
export const MIDNIGHT = new Color("#212a38");

function roundedRect(w: number, d: number, r: number) {
  const s = new Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Slab of plan `w × d` (x × z), `h` thick from y = 0, rounded corners and
 * softened edges. Shape y maps to -z: built centered, then moved by the caller.
 */
function slab(w: number, d: number, h: number, r: number, edge: number) {
  const geometry = new ExtrudeGeometry(
    roundedRect(w - 2 * edge, d - 2 * edge, Math.max(0.001, r - edge)),
    {
      depth: Math.max(0.0001, h - 2 * edge),
      bevelEnabled: edge > 0,
      bevelThickness: edge,
      bevelSize: edge,
      bevelSegments: 4,
      curveSegments: 10,
    },
  );
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, edge, 0);
  return geometry;
}

/* Keyboard: 6 rows of 14.5 units (fn row, numbers… space and arrows). */
const PITCH = 0.18;
const KEY_GAP = 0.024;
const ROWS: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5], // last: Touch ID
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75],
  [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
  [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1], // last three: arrows
];
const KEYBOARD_BACK = -DEPTH / 2 + 0.16;

function keyboardGeometry(): { keys: BufferGeometry; touchId: BufferGeometry } {
  const parts: BufferGeometry[] = [];
  let touchId: BufferGeometry | null = null;
  const width = 14.5 * PITCH;
  const key = (w: number, d: number, x: number, z: number) => {
    const g = slab(w, d, 0.009, 0.022, 0.003);
    g.translate(x, BASE_H - 0.004, z);
    return g;
  };
  ROWS.forEach((row, r) => {
    let u = 0;
    const z = KEYBOARD_BACK + (r + 0.5) * PITCH;
    row.forEach((units, k) => {
      const w = units * PITCH - KEY_GAP;
      const x = -width / 2 + (u + units / 2) * PITCH;
      u += units;
      const arrows = r === 5 && k >= row.length - 3;
      if (r === 0 && k === row.length - 1) {
        touchId = key(PITCH - KEY_GAP, PITCH - KEY_GAP, x + 0.25 * PITCH, z);
      } else if (arrows && k === row.length - 2) {
        // Up and down share one slot, half height each.
        const half = (PITCH - KEY_GAP * 1.5) / 2;
        parts.push(key(w, half, x, z - half / 2 - KEY_GAP / 4));
        parts.push(key(w, half, x, z + half / 2 + KEY_GAP / 4));
      } else if (arrows) {
        const half = (PITCH - KEY_GAP * 1.5) / 2;
        parts.push(key(w, half, x, z + half / 2 + KEY_GAP / 4));
      } else {
        parts.push(key(w, PITCH - KEY_GAP, x, z));
      }
    });
  });
  const keys = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return { keys, touchId: touchId ?? key(0.1, 0.1, 0, 0) };
}

function logoGeometry() {
  const data = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${APPLE_PATH}"/></svg>`,
  );
  const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
  const geometry = new ExtrudeGeometry(shapes, {
    depth: 0.0006,
    bevelEnabled: false,
    curveSegments: 16,
  });
  // SVG units (100 × 120, y down) → 0.32 tall, lying on the lid, its top
  // towards the lid's free edge: upright for whoever faces the open lid's
  // back, upside down seen from the front when closed, like the real one.
  const scale = 0.32 / 120;
  geometry.translate(-50, -56, 0);
  geometry.scale(-scale, scale, 1);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

type Props = { lidAngle?: number };

export const MacBook = forwardRef<Group, Props>(function MacBook(
  { lidAngle = 0 },
  lidRef,
) {
  const parts = useMemo(() => {
    const body = slab(WIDTH, DEPTH, BASE_H, CORNER, EDGE);
    const lid = slab(WIDTH, DEPTH, LID_T, CORNER, EDGE * 0.8);
    lid.translate(0, 0, DEPTH / 2); // hinge at z = 0 (lid local)
    const bezel = slab(WIDTH - 0.03, DEPTH - 0.03, 0.002, CORNER - 0.015, 0);
    bezel.translate(0, -0.0012, DEPTH / 2);
    const { keys, touchId } = keyboardGeometry();
    const trackpad = slab(1.36, 0.74, 0.0016, 0.05, 0.0008);
    trackpad.translate(0, BASE_H - 0.0008, DEPTH / 2 - 0.1 - 0.37);
    const logo = logoGeometry();
    logo.translate(0, LID_T - 0.0004, DEPTH / 2 + 0.02);
    return { body, lid, bezel, keys, touchId, trackpad, logo };
  }, []);

  const materials = useMemo(() => {
    const metal = new MeshPhysicalMaterial({
      color: MIDNIGHT,
      metalness: 1,
      roughness: 0.4,
      anisotropy: 0.5,
      // Anodizing: a faint uncolored sheen on top of the tinted metal.
      clearcoat: 0.08,
      clearcoatRoughness: 0.4,
    });
    // Same anodizing, the glass trackpad is smoother.
    const trackpad = metal.clone();
    trackpad.roughness = 0.24;
    trackpad.anisotropy = 0;
    trackpad.color = MIDNIGHT.clone().offsetHSL(0, 0, 0.015);
    const logo = metal.clone();
    logo.roughness = 0.08;
    logo.anisotropy = 0;
    logo.side = DoubleSide; // mirrored geometry: its winding is flipped
    logo.color = MIDNIGHT.clone().offsetHSL(0, -0.05, 0.06);
    const keys = new MeshPhysicalMaterial({
      color: "#0d0e10",
      metalness: 0,
      roughness: 0.62,
      clearcoat: 0.15,
      clearcoatRoughness: 0.5,
    });
    const touchId = new MeshPhysicalMaterial({
      color: "#050506",
      roughness: 0.15,
      clearcoat: 1,
    });
    const glass = new MeshPhysicalMaterial({
      color: "#030304",
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.12,
    });
    const hinge = new MeshPhysicalMaterial({
      color: "#16191e",
      metalness: 1,
      roughness: 0.45,
    });
    return { metal, trackpad, logo, keys, touchId, glass, hinge };
  }, []);

  return (
    <group>
      <mesh geometry={parts.body} material={materials.metal} castShadow />
      <mesh geometry={parts.keys} material={materials.keys} />
      <mesh geometry={parts.touchId} material={materials.touchId} />
      <mesh geometry={parts.trackpad} material={materials.trackpad} />
      {/* Hinge, between the keyboard and the display. */}
      <mesh
        position={[0, BASE_H + 0.005, -DEPTH / 2 + HINGE_INSET]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.hinge}
      >
        <cylinderGeometry args={[0.03, 0.03, WIDTH - 0.56, 24]} />
      </mesh>
      <group
        ref={lidRef}
        position={[0, HINGE.y, HINGE.z]}
        rotation={[-lidAngle, 0, 0]}
      >
        <group position={[0, 0, -HINGE_INSET]}>
          <mesh geometry={parts.lid} material={materials.metal} castShadow />
          <mesh geometry={parts.bezel} material={materials.glass} />
          <mesh geometry={parts.logo} material={materials.logo} />
        </group>
      </group>
    </group>
  );
});
