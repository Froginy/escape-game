"use client";

/*
 * Demo object built from Three.js primitives. A real object would load a glTF
 * with useGLTF(modelUrl("id"), false) and look parts up by their Blender name
 * (nodes.tiroir, nodes.cle…), animating them relative to their initial transform.
 */
import { useCursor } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import gsap from "gsap";
import { useRef, useState } from "react";
import type { Group } from "three";
import { ITEMS } from "@/game/items";
import { useGameStore } from "@/game/store";
import type { ModelProps } from "./index";

const WOOD = "#8b5a2b";
const WOOD_DARK = "#5c3a1a";
const BRASS = "#d4a017";

// Body: x ∈ [-0.3, 0.3], y ∈ [0, 0.35], z ∈ [-0.2, 0.2], walls 2 cm.
const T = 0.02;
const DRAWER_TRAVEL = 0.26;

export function Coffret({ focus, resetView }: ModelProps) {
  const drawerRef = useRef<Group>(null);
  const keyRef = useRef<Group>(null);
  const busy = useRef(false);
  const [hovered, setHovered] = useState<"tiroir" | "cle" | null>(null);
  useCursor(hovered !== null);

  const drawerOpen = useGameStore((s) => s.flags.includes("tiroir-ouvert"));
  const keyTaken = useGameStore((s) => s.pickedUp.includes("cle"));
  // Initial drawer position only; afterwards GSAP owns it.
  const [drawerPosition] = useState<[number, number, number]>(() => [
    0,
    T,
    useGameStore.getState().flags.includes("tiroir-ouvert") ? DRAWER_TRAVEL : 0,
  ]);

  const toggleDrawer = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const drawer = drawerRef.current;
    if (!drawer || busy.current) return;
    busy.current = true;
    const store = useGameStore.getState();
    const opening = !store.flags.includes("tiroir-ouvert");
    if (opening) focus("tiroir");
    gsap.to(drawer.position, {
      z: opening ? DRAWER_TRAVEL : 0,
      duration: 0.9,
      ease: "power3.inOut",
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
          resetView();
        },
      })
      .to(key.position, { y: key.position.y + 0.12, duration: 0.35 })
      .to(key.scale, { x: 0, y: 0, z: 0, duration: 0.25 }, ">-0.05");
  };

  return (
    <group>
      {/* Body */}
      <mesh position={[0, T / 2, 0]}>
        <boxGeometry args={[0.6, T, 0.4]} />
        <meshStandardMaterial color={WOOD} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.35 - T / 2, 0]}>
        <boxGeometry args={[0.6, T, 0.4]} />
        <meshStandardMaterial color={WOOD} roughness={0.7} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (0.3 - T / 2), 0.175, 0]}>
          <boxGeometry args={[T, 0.35, 0.4]} />
          <meshStandardMaterial color={WOOD} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 0.175, -0.2 + T / 2]}>
        <boxGeometry args={[0.6, 0.35, T]} />
        <meshStandardMaterial color={WOOD} roughness={0.7} />
      </mesh>
      {/* Front panel above the drawer opening (opening: y ∈ [0.02, 0.18]) */}
      <mesh position={[0, 0.255, 0.2 - T / 2]}>
        <boxGeometry args={[0.56, 0.15, T]} />
        <meshStandardMaterial color={WOOD} roughness={0.7} />
      </mesh>

      {/* Drawer ("tiroir" node in a Blender model). Only its front toggles it,
          so clicking inside the open drawer does not close it. */}
      <group ref={drawerRef} name="tiroir" position={drawerPosition}>
        <mesh position={[0, 0.005, 0.005]}>
          <boxGeometry args={[0.54, 0.01, 0.37]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.8} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.265, 0.06, 0.005]}>
            <boxGeometry args={[0.01, 0.11, 0.37]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 0.06, -0.175]}>
          <boxGeometry args={[0.54, 0.11, 0.01]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.8} />
        </mesh>
        <group
          name="tiroir-facade"
          onClick={toggleDrawer}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered("tiroir");
          }}
          onPointerOut={() => setHovered(null)}
        >
          <mesh position={[0, 0.078, 0.19]}>
            <boxGeometry args={[0.555, 0.155, T]} />
            <meshStandardMaterial
              color={WOOD}
              roughness={0.6}
              emissive={hovered === "tiroir" ? "#3a2410" : "#000000"}
            />
          </mesh>
          <mesh position={[0, 0.078, 0.212]}>
            <sphereGeometry args={[0.016, 24, 16]} />
            <meshStandardMaterial color={BRASS} metalness={1} roughness={0.3} />
          </mesh>
        </group>

        {/* Key inside the drawer */}
        {!keyTaken && (
          <group
            ref={keyRef}
            name="cle"
            position={[0.02, 0.016, 0.02]}
            rotation={[0, 0.5, 0]}
            onClick={takeKey}
            onPointerOver={(e) => {
              e.stopPropagation();
              if (drawerOpen) setHovered("cle");
            }}
            onPointerOut={() => setHovered(null)}
          >
            {/* Invisible hit area: the key alone is a tiny target */}
            <mesh position={[-0.02, 0, 0]}>
              <boxGeometry args={[0.16, 0.03, 0.06]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.07, 0, 0]}>
              <torusGeometry args={[0.022, 0.006, 12, 32]} />
              <meshStandardMaterial
                color={BRASS}
                metalness={1}
                roughness={0.25}
                emissive={hovered === "cle" ? "#4a3500" : "#000000"}
              />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.006, 0.006, 0.1, 12]} />
              <meshStandardMaterial
                color={BRASS}
                metalness={1}
                roughness={0.25}
              />
            </mesh>
            {[0.03, 0.045].map((x) => (
              <mesh key={x} position={[x, 0, 0.012]}>
                <boxGeometry args={[0.008, 0.006, 0.018]} />
                <meshStandardMaterial
                  color={BRASS}
                  metalness={1}
                  roughness={0.25}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}
