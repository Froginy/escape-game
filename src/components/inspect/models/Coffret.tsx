"use client";

/*
 * Demo object built from Three.js primitives. A real object would load a glTF
 * with useGLTF(modelUrl("id"), false) and look parts up by their Blender name
 * (nodes.tiroir, nodes.trappe, nodes.cle…), animating them relative to their
 * initial transform.
 *
 * Design test: the drawer has a false bottom. The key found on it opens a small
 * lock; the trap lifts and reveals a note with the padlock code of scene B.
 */
import { useCursor } from "@react-three/drei";
import type { ThreeElements, ThreeEvent } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import { BoxGeometry, CanvasTexture, type Group, SRGBColorSpace } from "three";
import {
  applyWoodUVs,
  getWoodTextures,
  type WoodTone,
} from "@/components/three/wood";
import { ITEMS } from "@/game/items";
import { useGameStore } from "@/game/store";
import type { ModelProps } from "./index";

const BRASS = "#d4a017";
const IRON = "#1a1410";

// Body: x ∈ [-0.3, 0.3], y ∈ [0, 0.35], z ∈ [-0.2, 0.2], walls 2 cm.
const T = 0.02;
const DRAWER_TRAVEL = 0.26;

/*
 * Drawer-local layout. Real floor top at y = 0.01; the false bottom's top
 * surface sits at FALSE_BOTTOM_Y, leaving a 1.6 cm hidden compartment.
 * The false bottom is a fixed rear part (z < 0) plus a hinged trap (z > 0)
 * whose hinge is at z = 0, outside the cabinet when the drawer is open.
 */
const FALSE_BOTTOM_Y = 0.034;
const PLATE = 0.008;
const TRAP_DEPTH = 0.176;
const TRAP_OPEN_ANGLE = -1.66; // ~95°, leans slightly back, clears the cabinet
const LOCK_Z = 0.08; // keyhole position on the trap (trap-local z)
const KEY_IN_START_Y = 0.09;
const KEY_IN_END_Y = 0.03;

/**
 * The clue is game content shown to the player (like a texture would be).
 * Answers are still only validated server-side (src/server/answers.ts).
 */
const NOTE_LINES = { code: "1234", hint: "le cadenas…" };

type Part = "tiroir" | "cle" | "serrure" | "trappe" | "note";

export function Coffret({ focus, resetView }: ModelProps) {
  const drawerRef = useRef<Group>(null);
  const keyRef = useRef<Group>(null);
  const trapRef = useRef<Group>(null);
  const insertedKeyRef = useRef<Group>(null);
  const busy = useRef(false);
  const trapOpen = useRef(false);
  const [hovered, setHovered] = useState<Part | null>(null);
  useCursor(hovered !== null);

  const drawerOpen = useGameStore((s) => s.flags.includes("tiroir-ouvert"));
  const keyTaken = useGameStore((s) => s.pickedUp.includes("cle"));
  const unlocked = useGameStore((s) =>
    s.flags.includes("double-fond-deverrouille"),
  );

  // Initial transforms only; afterwards GSAP owns them.
  const [initial] = useState(() => {
    const { flags } = useGameStore.getState();
    const isUnlocked = flags.includes("double-fond-deverrouille");
    return {
      drawer: [0, T, flags.includes("tiroir-ouvert") ? DRAWER_TRAVEL : 0] as [
        number,
        number,
        number,
      ],
      insertedKeyVisible: isUnlocked,
      insertedKeyY: isUnlocked ? KEY_IN_END_Y : KEY_IN_START_Y,
      insertedKeyTurn: isUnlocked ? Math.PI / 2 : 0,
    };
  });

  const noteTexture = useNoteTexture();

  const hover = (part: Part, enabled = true) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (enabled) setHovered(part);
    },
    onPointerOut: () => setHovered(null),
  });

  const animateTrap = (open: boolean, onComplete?: () => void) => {
    const trap = trapRef.current;
    if (!trap) return gsap.timeline({ onComplete });
    trapOpen.current = open;
    return gsap.timeline({ onComplete }).to(trap.rotation, {
      x: open ? TRAP_OPEN_ANGLE : 0,
      duration: open ? 0.9 : 0.6,
      ease: open ? "power2.out" : "power2.inOut",
    });
  };

  const toggleDrawer = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const drawer = drawerRef.current;
    if (!drawer || busy.current) return;
    busy.current = true;
    const store = useGameStore.getState();
    const opening = !store.flags.includes("tiroir-ouvert");
    if (opening) focus("tiroir");

    const timeline = gsap.timeline({
      onComplete: () => {
        busy.current = false;
        if (opening) {
          store.setFlag("tiroir-ouvert");
        } else {
          store.clearFlag("tiroir-ouvert");
          resetView();
        }
      },
    });
    // An open trap would go through the cabinet: close it first.
    if (!opening && trapOpen.current) timeline.add(animateTrap(false));
    timeline.to(drawer.position, {
      z: opening ? DRAWER_TRAVEL : 0,
      duration: 0.9,
      ease: "power3.inOut",
    });
  };

  const takeKey = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const key = keyRef.current;
    if (!key || busy.current || !drawerOpen) return;
    busy.current = true;
    setHovered(null);
    gsap
      .timeline({
        onComplete: () => {
          busy.current = false;
          const store = useGameStore.getState();
          store.pickUp("cle");
          store.showMessage(`Vous avez trouvé : ${ITEMS.cle.name}`);
          // Stay on the drawer: the keyhole is right there.
          focus("double-fond");
        },
      })
      .to(key.position, { y: key.position.y + 0.12, duration: 0.35 })
      .to(key.scale, { x: 0, y: 0, z: 0, duration: 0.25 }, ">-0.05");
  };

  const toggleTrap = () => {
    if (busy.current) return;
    busy.current = true;
    const opening = !trapOpen.current;
    if (opening) focus("note");
    animateTrap(opening, () => {
      busy.current = false;
      if (!opening) focus("double-fond");
    });
  };

  const operateLock = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (busy.current || !drawerOpen) return;
    const store = useGameStore.getState();
    if (store.flags.includes("double-fond-deverrouille")) {
      toggleTrap();
      return;
    }
    if (!store.inventory.includes("cle")) {
      store.showMessage("Une minuscule serrure, au fond du tiroir…");
      focus("double-fond");
      return;
    }
    const insertedKey = insertedKeyRef.current;
    if (!insertedKey) return;

    busy.current = true;
    setHovered(null);
    store.removeItem("cle");
    focus("double-fond");
    insertedKey.visible = true;
    gsap
      .timeline({
        onComplete: () => {
          busy.current = false;
          store.setFlag("double-fond-deverrouille");
          store.showMessage("Clic. Le double fond se soulève.");
        },
      })
      .fromTo(
        insertedKey.position,
        { y: KEY_IN_START_Y },
        { y: KEY_IN_END_Y, duration: 0.6, ease: "power2.in" },
      )
      .to(insertedKey.rotation, {
        y: Math.PI / 2,
        duration: 0.45,
        ease: "back.out(2)",
      })
      .call(() => focus("note"))
      .add(animateTrap(true), ">0.15");
  };

  const clickTrap = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (busy.current || !drawerOpen) return;
    if (useGameStore.getState().flags.includes("double-fond-deverrouille")) {
      toggleTrap();
    } else {
      useGameStore.getState().showMessage("Le fond sonne creux…");
    }
  };

  return (
    <group>
      {/* Body. Boards butt against each other without overlapping: two
          coplanar faces with different textures flicker (z-fighting).
          Top and bottom cover the sides; back and front panel sit between. */}
      <Board size={[0.6, T, 0.4]} position={[0, T / 2, 0]} seed={1} />
      <Board size={[0.6, T, 0.4]} position={[0, 0.35 - T / 2, 0]} seed={2} />
      {[-1, 1].map((side) => (
        <Board
          key={side}
          size={[T, 0.35 - 2 * T, 0.4]}
          position={[side * (0.3 - T / 2), 0.175, 0]}
          seed={3 + side}
          grain={1}
        />
      ))}
      <Board
        size={[0.6 - 2 * T, 0.35 - 2 * T, T]}
        position={[0, 0.175, -0.2 + T / 2]}
        seed={5}
      />
      {/* Front panel above the drawer opening (opening: y ∈ [0.02, 0.18]) */}
      <Board
        size={[0.56, 0.15, T]}
        position={[0, 0.255, 0.2 - T / 2]}
        seed={6}
      />

      {/* Drawer ("tiroir" node in a Blender model). Only its front toggles it,
          so clicking inside the open drawer does not close it. */}
      <group ref={drawerRef} name="tiroir" position={initial.drawer}>
        {/* Real floor, walls */}
        <Board
          size={[0.54, 0.01, 0.37]}
          position={[0, 0.005, 0.005]}
          tone="dark"
          seed={10}
        />
        {[-1, 1].map((side) => (
          <Board
            key={side}
            size={[0.01, 0.105, 0.37]}
            position={[side * 0.265, 0.0625, 0.005]}
            tone="dark"
            seed={12 + side}
          />
        ))}
        <Board
          size={[0.52, 0.105, 0.01]}
          position={[0, 0.0625, -0.175]}
          tone="dark"
          seed={14}
        />

        {/* Hidden compartment: the note with the code */}
        <mesh
          name="note"
          position={[0.01, 0.0105, 0.07]}
          rotation={[-Math.PI / 2, 0, 0.12]}
          onClick={(e) => {
            e.stopPropagation();
            if (!busy.current) focus("note");
          }}
          {...hover("note")}
        >
          <planeGeometry args={[0.15, 0.1]} />
          <meshStandardMaterial
            map={noteTexture}
            roughness={0.95}
            emissive={hovered === "note" ? "#2a2416" : "#000000"}
          />
        </mesh>

        {/* False bottom, fixed rear part (z ∈ [-0.17, 0]) */}
        <Board
          size={[0.52, PLATE, 0.168]}
          position={[0, FALSE_BOTTOM_Y - PLATE / 2, -0.086]}
          tone="dark"
          seed={15}
        />

        {/* False bottom, hinged trap ("trappe"), pivot on its rear edge */}
        <group
          ref={trapRef}
          name="trappe"
          position={[0, FALSE_BOTTOM_Y, 0.002]}
        >
          {/* Same board as the fixed part (seed 15): the cut is barely visible */}
          <Board
            size={[0.52, PLATE, TRAP_DEPTH]}
            position={[0, -PLATE / 2, TRAP_DEPTH / 2]}
            tone="dark"
            seed={16}
            grain={0}
            emissive={hovered === "trappe" ? "#2a1a0a" : "#000000"}
            onClick={clickTrap}
            {...hover("trappe", unlocked)}
          />

          {/* Keyhole ("serrure") */}
          <group
            name="serrure"
            position={[0, 0, LOCK_Z]}
            onClick={operateLock}
            {...hover("serrure", drawerOpen)}
          >
            <mesh>
              <boxGeometry args={[0.05, 0.012, 0.05]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <mesh position={[0, 0.001, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.002, 32]} />
              <meshStandardMaterial
                color={BRASS}
                metalness={1}
                roughness={0.3}
                emissive={hovered === "serrure" ? "#4a3500" : "#000000"}
              />
            </mesh>
            <mesh position={[0, 0.0021, -0.003]}>
              <cylinderGeometry args={[0.0035, 0.0035, 0.0005, 16]} />
              <meshStandardMaterial color={IRON} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.0021, 0.002]}>
              <boxGeometry args={[0.003, 0.0005, 0.009]} />
              <meshStandardMaterial color={IRON} roughness={0.9} />
            </mesh>

            {/* The key once used: stays in the lock, rises with the trap */}
            <group
              ref={insertedKeyRef}
              visible={initial.insertedKeyVisible}
              position={[0, initial.insertedKeyY, 0]}
              rotation={[0, initial.insertedKeyTurn, 0]}
            >
              <group rotation={[0, 0, -Math.PI / 2]}>
                <KeyMeshes />
              </group>
            </group>
          </group>
        </group>

        {/* Key lying on the false bottom */}
        {!keyTaken && (
          <group
            ref={keyRef}
            name="cle"
            position={[-0.12, FALSE_BOTTOM_Y + 0.006, 0.06]}
            rotation={[0, 0.5, 0]}
            onClick={takeKey}
            {...hover("cle", drawerOpen)}
          >
            {/* Invisible hit area: the key alone is a tiny target */}
            <mesh position={[-0.02, 0, 0]}>
              <boxGeometry args={[0.16, 0.03, 0.06]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <KeyMeshes highlight={hovered === "cle"} />
          </group>
        )}

        {/* Drawer front + knob */}
        <group name="tiroir-facade" onClick={toggleDrawer} {...hover("tiroir")}>
          <Board
            size={[0.555, 0.155, T]}
            position={[0, 0.078, 0.19]}
            seed={7}
            emissive={hovered === "tiroir" ? "#3a2410" : "#000000"}
          />
          <mesh position={[0, 0.078, 0.212]}>
            <sphereGeometry args={[0.016, 24, 16]} />
            <meshStandardMaterial color={BRASS} metalness={1} roughness={0.3} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * A wooden board: box with world-scaled UVs and the procedural wood texture.
 * `seed` shifts the texture so boards differ; `grain` forces the grain axis
 * (0 x, 1 y, 2 z; default: longest side).
 */
function Board({
  size,
  seed = 0,
  grain,
  tone = "medium",
  emissive = "#000000",
  ...props
}: {
  size: [number, number, number];
  seed?: number;
  grain?: 0 | 1 | 2;
  tone?: WoodTone;
  emissive?: string;
} & Omit<ThreeElements["mesh"], "geometry" | "material">) {
  const [width, height, depth] = size;
  const geometry = useMemo(() => {
    const box = new BoxGeometry(width, height, depth);
    applyWoodUVs(box, { seed, grain });
    return box;
  }, [width, height, depth, seed, grain]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const textures = getWoodTextures(tone);

  return (
    <mesh geometry={geometry} {...props}>
      {/* Varnished wood: rough-ish base, thin glossy clear coat */}
      <meshPhysicalMaterial
        map={textures.map}
        roughnessMap={textures.roughnessMap}
        bumpMap={textures.bumpMap}
        bumpScale={0.6}
        roughness={tone === "dark" ? 0.95 : 0.85}
        clearcoat={tone === "dark" ? 0.1 : 0.45}
        clearcoatRoughness={0.35}
        emissive={emissive}
      />
    </mesh>
  );
}

/** Key lying along +x: ring at -x, bit (teeth) at +x. */
function KeyMeshes({ highlight = false }: { highlight?: boolean }) {
  return (
    <>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.07, 0, 0]}>
        <torusGeometry args={[0.022, 0.006, 12, 32]} />
        <meshStandardMaterial
          color={BRASS}
          metalness={1}
          roughness={0.25}
          emissive={highlight ? "#4a3500" : "#000000"}
        />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.006, 0.006, 0.1, 12]} />
        <meshStandardMaterial color={BRASS} metalness={1} roughness={0.25} />
      </mesh>
      {[0.03, 0.045].map((x) => (
        <mesh key={x} position={[x, 0, 0.012]}>
          <boxGeometry args={[0.008, 0.006, 0.018]} />
          <meshStandardMaterial color={BRASS} metalness={1} roughness={0.25} />
        </mesh>
      ))}
    </>
  );
}

/** Paper note drawn on a canvas: no font or image download. */
function useNoteTexture(): CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#efe4c8";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "rgba(120, 90, 60, 0.18)";
      ctx.lineWidth = 2;
      for (let y = 70; y < canvas.height; y += 56) {
        ctx.beginPath();
        ctx.moveTo(30, y);
        ctx.lineTo(canvas.width - 30, y);
        ctx.stroke();
      }
      ctx.fillStyle = "#2b2118";
      ctx.textAlign = "center";
      ctx.font = "italic bold 170px Georgia, 'Times New Roman', serif";
      ctx.fillText(NOTE_LINES.code, canvas.width / 2, 245);
      ctx.font = "italic 44px Georgia, 'Times New Roman', serif";
      ctx.fillText(NOTE_LINES.hint, canvas.width / 2, 340);
    }
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 8;
    return result;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
