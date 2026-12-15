"use client";

/*
 * Full-screen 3D inspection overlay (React Three Fiber), loaded on demand via
 * next/dynamic so three.js stays out of the initial bundle.
 * Camera: orbit around and above the object, never below, no pan.
 */
import {
  CameraControls,
  CameraControlsImpl,
  ContactShadows,
  Environment,
} from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import gsap from "gsap";
import { Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import { getPanoQuality, panoUrl } from "@/game/assets";
import { type CameraView, OBJECTS } from "@/game/objects";
import { getScene } from "@/game/scenes";
import { resolvePanorama, useGameStore } from "@/game/store";
import type { ObjectId } from "@/game/types";
import { CloseButton } from "../ui/CloseButton";
import { MODELS } from "./models";

const { ACTION } = CameraControlsImpl;

/** Polar angle limits: from slightly off the top to just above the horizon. */
const MIN_POLAR = 0.15;
const MAX_POLAR = Math.PI / 2 - 0.05;

/*
 * Environment lighting from the room panorama. The image is already in the
 * HTTP cache (the 360 viewer loaded it), so this costs no bandwidth; it is
 * downscaled to 1024×512, plenty for lighting and far lighter on GPU memory.
 */
const envCache = new Map<string, Promise<Texture>>();
function loadEnvTexture(url: string): Promise<Texture> {
  let promise = envCache.get(url);
  if (!promise) {
    promise = (async () => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 512;
      canvas.getContext("2d")?.drawImage(image, 0, 0, 1024, 512);
      const texture = new CanvasTexture(canvas);
      texture.mapping = EquirectangularReflectionMapping;
      texture.colorSpace = SRGBColorSpace;
      return texture;
    })();
    envCache.set(url, promise);
  }
  return promise;
}

function PanoEnvironment({ url }: { url: string }) {
  const texture = use(loadEnvTexture(url));
  return <Environment map={texture} environmentIntensity={1} />;
}

export default function InspectView({ objectId }: { objectId: ObjectId }) {
  const object = OBJECTS[objectId];
  const Model = MODELS[object.model];
  const rootRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<CameraControlsImpl | null>(null);
  const closing = useRef(false);

  // Fixed for the lifetime of the overlay: a variant swap of the room
  // panorama while inspecting must not re-suspend the scene.
  const [envUrl] = useState(() => {
    const state = useGameStore.getState();
    return panoUrl(
      resolvePanorama(getScene(state.sceneId), state),
      getPanoQuality(),
    );
  });

  useEffect(() => {
    const tween = gsap.fromTo(
      rootRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.45, ease: "power2.out" },
    );
    return () => {
      tween.kill();
    };
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    gsap.to(rootRef.current, {
      opacity: 0,
      duration: 0.3,
      ease: "power2.in",
      onComplete: () => useGameStore.getState().closeInspect(),
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const lookAt = useCallback((view: CameraView, transition: boolean) => {
    const [px, py, pz] = view.position;
    const [tx, ty, tz] = view.target;
    controlsRef.current?.setLookAt(px, py, pz, tx, ty, tz, transition);
  }, []);

  const focus = useCallback(
    (name: string) => {
      const view = object.views[name];
      if (view) lookAt(view, true);
    },
    [object, lookAt],
  );
  const resetView = useCallback(
    () => lookAt(object.overview, true),
    [object, lookAt],
  );

  const setControls = useCallback(
    (controls: CameraControlsImpl | null) => {
      if (controls && controlsRef.current !== controls) {
        controlsRef.current = controls;
        lookAt(object.overview, false);
      }
    },
    [object, lookAt],
  );

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-20 flex items-center justify-center bg-night/80 p-4 pt-24 pb-44 opacity-0"
      role="dialog"
      aria-modal="true"
      aria-label={object.name}
    >
      <div className="panel relative h-full max-h-[640px] w-full max-w-[760px] overflow-hidden bg-[radial-gradient(circle,rgb(207_174_104/0.18)_15%,transparent_45%)]">
        <div className="pointer-events-none absolute inset-3.5 rounded-xl border border-gold/40" />
        <Canvas
          dpr={[1, 2]}
          camera={{
            position: object.overview.position,
            fov: 40,
            near: 0.01,
            far: 50,
          }}
        >
          <Suspense fallback={null}>
            <PanoEnvironment url={envUrl} />
            <Model focus={focus} resetView={resetView} />
            <ContactShadows
              position={[0, 0, 0]}
              opacity={0.6}
              scale={2.5}
              blur={2.2}
              far={0.8}
              resolution={512}
            />
          </Suspense>
          <directionalLight position={[2, 4, 3]} intensity={0.6} />
          <CameraControls
            ref={setControls}
            makeDefault
            minPolarAngle={MIN_POLAR}
            maxPolarAngle={MAX_POLAR}
            minDistance={object.distance.min}
            maxDistance={object.distance.max}
            smoothTime={0.35}
            draggingSmoothTime={0.12}
            mouseButtons={{
              left: ACTION.ROTATE,
              middle: ACTION.DOLLY,
              right: ACTION.NONE,
              wheel: ACTION.DOLLY,
            }}
            touches={{
              one: ACTION.TOUCH_ROTATE,
              two: ACTION.TOUCH_DOLLY,
              three: ACTION.NONE,
            }}
          />
        </Canvas>

        <h2 className="pointer-events-none absolute left-8 top-7 font-display text-2xl font-semibold">
          {object.name}
        </h2>
        <CloseButton onClick={close} className="absolute right-2.5 top-2.5" />
        <button
          type="button"
          onClick={resetView}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 cursor-pointer rounded-full border border-gold bg-panel px-5 py-2 font-display text-lg font-semibold hover:bg-moss"
        >
          Vue d'ensemble
        </button>
      </div>
    </div>
  );
}
