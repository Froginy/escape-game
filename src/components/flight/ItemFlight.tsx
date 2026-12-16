"use client";

/*
 * A small item picked up (the studio badge, the office keys): its 3D model
 * takes the place of the one in the photo, rises to the player turning its
 * face to them, shows its name, then dives into the inventory slot it goes
 * to. Same principle as the laptop of room 102: the 3D camera is the
 * panorama's (same fov, at the origin), so the item starts exactly where it
 * was drawn. The pickup itself (inventory, message) runs on landing.
 * Loaded on demand (next/dynamic, ssr: false): three.js stays out of the
 * initial bundle.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box3,
  type Camera,
  MathUtils,
  Matrix4,
  type PerspectiveCamera,
  Quaternion,
  Sphere,
  Vector3,
} from "three";
import { loadEnvTexture } from "@/components/three/env-texture";
import { createKeys } from "@/components/three/keys";
import { createBadgeStudio } from "@/components/viewer/pano-objects/badge-studio";
import type { PanoObject } from "@/components/viewer/pano-objects/shared";
import { runMarkerAction } from "@/game/actions";
import { ITEMS } from "@/game/items";
import { type ItemFlight as Flight, useGameStore } from "@/game/store";
import type { ItemId } from "@/game/types";
import { playJingle, playWhoosh } from "./sounds";

const MODELS: Partial<Record<ItemId, () => PanoObject>> = {
  "badge-studio": createBadgeStudio,
  "cles-bureau": createKeys,
};

const RISE_S = 1.1;
const HOLD_S = 1.5;
const DIVE_S = 0.6;
/** Part of the half-height of the view the item fills when it is close. */
const CLOSE_SIZE = 0.5;
const UP = new Vector3(0, 1, 0);

/** Center of the free inventory slot, in pixels (where the item lands). */
function slotCenter(itemCount: number): { x: number; y: number } {
  const slots = document.querySelectorAll("[data-inventory-slots] > li");
  const slot = slots[Math.min(itemCount, slots.length - 1)];
  if (!slot) return { x: window.innerWidth / 2, y: window.innerHeight - 60 };
  const box = slot.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Point at `depth` in front of the camera, under the pixel (x, y). */
function pointAt(camera: Camera, x: number, y: number, depth: number) {
  const ndc = new Vector3(
    (x / window.innerWidth) * 2 - 1,
    1 - (y / window.innerHeight) * 2,
    0.5,
  );
  const ray = ndc.unproject(camera).normalize();
  return ray.multiplyScalar(depth / -ray.z);
}

type Progress = { rise: number; hold: number; dive: number };

function FlyingItem({
  flight,
  progress,
}: {
  flight: Flight;
  progress: Progress;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);
  const item = useMemo(() => MODELS[flight.itemId]?.() ?? null, [flight]);

  useEffect(() => {
    if (!item) return;
    if (flight.envUrl) {
      loadEnvTexture(flight.envUrl)
        .then((texture) => {
          item.setEnvMap(texture);
          invalidate();
        })
        .catch(() => {});
    }
    return () => item.dispose();
  }, [item, flight.envUrl, invalidate]);

  // Start (in the photo), close (in front of the player), end (the slot).
  const poses = useMemo(() => {
    if (!item) return null;
    camera.fov = flight.vFov;
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const start = {
      position: new Vector3(),
      quaternion: new Quaternion(),
      scale: new Vector3(),
    };
    new Matrix4()
      .fromArray(flight.matrix)
      .decompose(start.position, start.quaternion, start.scale);

    const bounds = new Box3()
      .setFromObject(item.root)
      .getBoundingSphere(new Sphere());
    // Size of the item on screen: its bounding sphere over CLOSE_SIZE of the
    // half-height of the view.
    const halfHeight = Math.tan(MathUtils.degToRad(flight.vFov / 2));
    const depth = bounds.radius / (CLOSE_SIZE * halfHeight);
    // Face up in the photo → face toward the player (lid of a card, keys
    // spread), tilted back a little so it reads as an object.
    const close = new Quaternion().setFromAxisAngle(
      new Vector3(1, 0, 0),
      MathUtils.degToRad(72),
    );
    const center = bounds.center.clone().applyQuaternion(close);
    const slot = slotCenter(useGameStore.getState().inventory.length);
    return {
      start,
      close: {
        position: new Vector3(0, 0, -depth).sub(center),
        quaternion: close,
      },
      end: pointAt(camera, slot.x, slot.y, depth * 1.4).sub(
        center.clone().multiplyScalar(0.15),
      ),
    };
  }, [item, camera, flight]);

  useFrame(({ clock }) => {
    if (!item || !poses) return;
    const { root } = item;
    const { start, close, end } = poses;
    const rise = progress.rise;
    // Rise: an arc toward the player, turning the face to them.
    root.position.lerpVectors(start.position, close.position, rise);
    root.position.y += Math.sin(rise * Math.PI) * 0.04;
    root.quaternion.slerpQuaternions(start.quaternion, close.quaternion, rise);
    root.scale.setScalar(MathUtils.lerp(start.scale.x, 1, rise));
    // Held up: a slow sway, so its depth shows.
    if (rise >= 1) {
      const sway = Math.sin(clock.elapsedTime * 1.6) * 0.32 * progress.hold;
      root.quaternion.premultiply(new Quaternion().setFromAxisAngle(UP, sway));
    }
    // Dive into the slot, shrinking.
    if (progress.dive > 0) {
      const t = progress.dive;
      root.position.lerp(end, t);
      root.scale.setScalar(MathUtils.lerp(1, 0.15, t));
    }
  });

  if (!item) return null;
  return <primitive object={item.root} />;
}

export default function ItemFlight() {
  const flight = useGameStore((s) => s.flight);
  const endFlight = useGameStore((s) => s.endFlight);
  const progress = useRef<Progress>({ rise: 0, hold: 0, dive: 0 });
  const [phase, setPhase] = useState<"rise" | "hold" | "dive">("rise");

  useEffect(() => {
    if (!flight) return;
    const p = progress.current;
    p.rise = 0;
    p.hold = 0;
    p.dive = 0;
    setPhase("rise");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const speed = reduced ? 0.35 : 1;
    if (flight.itemId === "cles-bureau") playJingle();
    else playWhoosh();
    const timeline = gsap.timeline({
      onComplete: () => {
        endFlight();
        runMarkerAction({ type: "pickup", itemId: flight.itemId });
      },
    });
    timeline
      .to(p, { rise: 1, duration: RISE_S * speed, ease: "power2.inOut" })
      .call(() => setPhase("hold"))
      .to(p, { hold: 1, duration: 0.5 * speed, ease: "sine.out" })
      .to(p, { hold: 0, duration: (HOLD_S - 0.5) * speed, ease: "sine.inOut" })
      .call(() => {
        setPhase("dive");
        playWhoosh(true);
      })
      .to(p, { dive: 1, duration: DIVE_S * speed, ease: "power2.in" });
    return () => {
      timeline.kill();
    };
  }, [flight, endFlight]);

  if (!flight) return null;
  const item = ITEMS[flight.itemId];
  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      <div
        className={`absolute inset-0 bg-black transition-opacity duration-700 ${
          phase === "dive" ? "opacity-0" : "opacity-45"
        }`}
      />
      <Canvas
        flat
        style={{ position: "absolute", inset: 0 }}
        dpr={[1, 2]}
        camera={{ fov: flight.vFov, near: 0.005, far: 20, position: [0, 0, 0] }}
        gl={{ antialias: true, alpha: true }}
      >
        <hemisphereLight args={["#fff7e8", "#3a352c", 0.5]} />
        <directionalLight position={[0.4, 1, 0.6]} intensity={1.1} />
        <FlyingItem flight={flight} progress={progress.current} />
      </Canvas>
      <p
        aria-live="polite"
        className={`absolute inset-x-0 top-[68%] text-center font-display text-3xl font-semibold text-cream drop-shadow-[0_2px_8px_rgb(0_0_0/0.8)] transition-opacity duration-500 ${
          phase === "hold" ? "opacity-100" : "opacity-0"
        }`}
      >
        {item.name}
      </p>
    </div>
  );
}
