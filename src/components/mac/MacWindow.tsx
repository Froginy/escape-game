"use client";

/*
 * The laptop of room 102. On click, a 3D MacBook Air takes the place of the
 * one in the photo, lifts off the table and comes to the middle of the
 * screen while the room darkens behind it; the first time it boots (logo,
 * progress bar, chime, 2 s). Its desktop is HTML laid onto the 3D display
 * (screen-transform.ts): sharp and clickable, as if using the laptop itself.
 * Closing puts it back on the table. The camera never moves: the laptop
 * comes to the player, it cannot be turned.
 * Loaded on demand (next/dynamic), stays mounted once opened: the laptop
 * stays on and the game keeps its progress.
 */
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import {
  type RefObject,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Group, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { claimReward } from "@/app/actions/claim-reward";
import { getScreenOrigin } from "@/game/screen-origin";
import { useGameStore } from "@/game/store";
import RobotGame from "../robot/RobotGame";
import type { Program } from "../robot/simulate";
import { CloseButton } from "../ui/CloseButton";
import {
  Desktop,
  type DesktopApi,
  type DesktopApp,
  SCREEN_H,
  SCREEN_W,
} from "./Desktop";
import {
  blend,
  fallbackOrigin,
  frontPose,
  OPEN_ANGLE,
  type Pose,
  placeCamera,
  tablePose,
} from "./flight";
import { AppleLogo, BlocBotIcon } from "./icons";
import { DISPLAY, DISPLAY_FRAME, MacBook } from "./MacBook";
import { quadTransform } from "./screen-transform";
import { playStartupChime } from "./startup-chime";

/**
 * hidden → flyIn → (booting, first time) → desktop → flyOut → hidden.
 */
type Phase = "hidden" | "flyIn" | "booting" | "desktop" | "flyOut";

const FLY_IN_S = 1.25;
const FLY_OUT_S = 0.9;
const BOOT_MS = 2000;
/** Room darkening behind the laptop. */
const DIM = 0.62;

/*
 * Neutral studio lighting, generated locally (no HDR to download), like a
 * product shot: the room's warm panorama turned the midnight blue grey-brown.
 * Big soft box above, strips on the sides for the edges, faint front fill
 * for a sheen on the glass.
 */
function StudioEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#0b0e13"]} />
      <Lightformer
        intensity={2.2}
        position={[0, 6, -1]}
        rotation-x={Math.PI / 2}
        scale={[12, 6, 1]}
      />
      <Lightformer
        intensity={1.3}
        position={[-6, 1.5, 1]}
        rotation-y={Math.PI / 2}
        scale={[10, 1.6, 1]}
      />
      <Lightformer
        intensity={1.3}
        position={[6, 1.5, 1]}
        rotation-y={-Math.PI / 2}
        scale={[10, 1.6, 1]}
      />
      <Lightformer
        intensity={0.5}
        position={[0, 2, 8]}
        rotation-y={Math.PI}
        scale={[8, 2, 1]}
      />
      <Lightformer
        form="ring"
        intensity={0.8}
        color="#9fb6ff"
        position={[-4, 4, -5]}
        scale={3}
      />
    </Environment>
  );
}

function Scene({
  phase,
  onArrived,
  onLeft,
  screen,
  scale,
}: {
  phase: Phase;
  onArrived: () => void;
  onLeft: () => void;
  screen: RefObject<HTMLDivElement | null>;
  scale: RefObject<number>;
}) {
  const body = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const flight = useRef({
    t: 0,
    from: null as Pose | null,
    to: null as Pose | null,
    current: {
      position: new Vector3(),
      quaternion: new Quaternion(),
      lid: OPEN_ANGLE,
    } as Pose,
  });

  const apply = useCallback((pose: Pose) => {
    body.current?.position.copy(pose.position);
    body.current?.quaternion.copy(pose.quaternion);
    if (lid.current) lid.current.rotation.x = -pose.lid;
  }, []);

  const show = useCallback(
    (t: number) => {
      const f = flight.current;
      f.t = t;
      if (f.from && f.to) apply(blend(f.from, f.to, t, f.current));
    },
    [apply],
  );

  // Flight in: from the photo's screen, as seen right now, to the front.
  // Waits for the canvas to have a size (it has none while hidden).
  const ready = size.width > 0 && size.height > 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new flight only when the phase changes, not on every resize
  useLayoutEffect(() => {
    if (phase !== "flyIn" || !ready) return;
    const origin = getScreenOrigin() ?? fallbackOrigin(size.width, size.height);
    placeCamera(camera, origin);
    const f = flight.current;
    f.to = frontPose(camera);
    f.from =
      tablePose(camera, origin.corners, size.width, size.height) ??
      tablePose(
        camera,
        fallbackOrigin(size.width, size.height).corners,
        size.width,
        size.height,
      ) ??
      f.to;
    show(0);
    const state = { t: 0 };
    const tween = gsap.to(state, {
      t: 1,
      duration: FLY_IN_S,
      ease: "power2.inOut",
      onUpdate: () => show(state.t),
      onComplete: onArrived,
    });
    return () => {
      tween.kill();
    };
  }, [phase, ready]);

  // Flight out: back to the table, from wherever the laptop is.
  useEffect(() => {
    if (phase !== "flyOut") return;
    const state = { t: flight.current.t };
    const tween = gsap.to(state, {
      t: 0,
      duration: FLY_OUT_S * Math.max(0.3, state.t),
      ease: "power2.inOut",
      onUpdate: () => show(state.t),
      onComplete: onLeft,
    });
    return () => {
      tween.kill();
    };
  }, [phase, show, onLeft]);

  // Resized while open: stay in front, as big as the new window allows.
  useEffect(() => {
    if (phase !== "booting" && phase !== "desktop") return;
    if (!size.width || !size.height) return;
    const f = flight.current;
    f.to = frontPose(camera);
    show(1);
    invalidate();
  }, [phase, size.width, size.height, camera, show, invalidate]);

  // Lay the HTML display onto the projected corners of the 3D one.
  const corners = useMemo(
    () => [new Vector3(), new Vector3(), new Vector3(), new Vector3()],
    [],
  );
  useFrame(() => {
    const element = screen.current;
    const group = lid.current;
    if (!element || !group || phase === "hidden" || !size.width) return;
    const half = DISPLAY.width / 2;
    const { top, bottom, y } = DISPLAY_FRAME;
    corners[0].set(-half, y, top);
    corners[1].set(half, y, top);
    corners[2].set(half, y, bottom);
    corners[3].set(-half, y, bottom);
    group.updateWorldMatrix(true, false);
    const points = corners.map((c) => {
      const p = group.localToWorld(c.clone()).project(camera);
      return {
        x: ((p.x + 1) / 2) * size.width,
        y: ((1 - p.y) / 2) * size.height,
      };
    }) as [
      { x: number; y: number },
      { x: number; y: number },
      { x: number; y: number },
      { x: number; y: number },
    ];
    element.style.transform = quadTransform(SCREEN_W, SCREEN_H, points);
    element.style.visibility = "visible";
    scale.current =
      Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) /
      SCREEN_W;
  });

  return (
    <group ref={body}>
      <MacBook ref={lid} lidAngle={OPEN_ANGLE} />
    </group>
  );
}

function BootScreen({ leaving }: { leaving: boolean }) {
  return (
    <div
      className="absolute inset-0 z-[2000] flex flex-col items-center justify-center gap-14 bg-black text-white transition-opacity duration-[450ms]"
      style={{ opacity: leaving ? 0 : 1 }}
    >
      <AppleLogo
        size={92}
        className="animate-[mac-fade-in_0.35s_ease-out_both]"
      />
      <div className="h-[5px] w-[230px] overflow-hidden rounded-full bg-white/25">
        <div
          className="h-full origin-left rounded-full bg-white"
          style={{
            animation: `mac-boot-progress ${BOOT_MS - 250}ms cubic-bezier(0.4, 0, 0.3, 1) 150ms both`,
          }}
        />
      </div>
    </div>
  );
}

function CodeNote({ code }: { code: string | null }) {
  return (
    <div className="flex h-full flex-col justify-center gap-3 px-7 text-[#1d1d1f]">
      {code ? (
        <>
          <p className="text-[15px] text-[#555]">
            Mission accomplie. Chiffre à noter :
          </p>
          <p className="font-mono text-5xl font-semibold tracking-[0.25em]">
            {code}
          </p>
        </>
      ) : (
        <p className="text-[15px]">
          Le code n'a pas pu être récupéré. Vérifie ta connexion et relance la
          dernière étape.
        </p>
      )}
    </div>
  );
}

export default function MacWindow({ open }: { open: boolean }) {
  const closeMinigame = useGameStore((s) => s.closeMinigame);
  const [phase, setPhase] = useState<Phase>("hidden");
  const [booted, setBooted] = useState(false);
  const [bootLeaving, setBootLeaving] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const scale = useRef(1);

  // Opened from the room: take off.
  if (open && phase === "hidden") setPhase("flyIn");

  const close = useCallback(() => {
    setPhase((p) => (p === "hidden" || p === "flyOut" ? p : "flyOut"));
  }, []);
  const onLeft = useCallback(() => {
    if (screen.current) screen.current.style.visibility = "hidden";
    setPhase("hidden");
    closeMinigame();
  }, [closeMinigame]);
  const onArrived = useCallback(() => {
    setPhase(booted ? "desktop" : "booting");
  }, [booted]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  // Boot: chime, 2 s of logo and progress, then the desktop.
  useEffect(() => {
    if (phase !== "booting") return;
    setBootLeaving(false);
    playStartupChime();
    const leave = window.setTimeout(() => setBootLeaving(true), BOOT_MS - 300);
    const done = window.setTimeout(() => {
      setBooted(true);
      setPhase("desktop");
    }, BOOT_MS + 150);
    return () => {
      clearTimeout(leave);
      clearTimeout(done);
    };
  }, [phase]);

  const apps = useMemo<DesktopApp[]>(() => {
    const claim = async (programs: Program[], desktop: DesktopApi) => {
      let code: string | null = null;
      try {
        const result = await claimReward({ minigameId: "robot", programs });
        if (result.ok) {
          code = result.code;
          useGameStore.getState().addClue("robot", result.code);
        }
      } catch {
        // Network error: the note says so.
      }
      desktop.openNote({
        id: "code",
        title: "code.txt",
        body: <CodeNote code={code} />,
      });
    };
    return [
      {
        id: "blocbot",
        name: "BlocBot",
        Icon: BlocBotIcon,
        window: { width: 1140, height: 680 },
        render: (desktop) => (
          <RobotGame onWin={(programs) => void claim(programs, desktop)} />
        ),
      },
    ];
  }, []);

  const flying = phase === "flyIn" || phase === "flyOut";
  const dimmed = phase !== "hidden" && phase !== "flyOut";
  const desktopShown = booted || phase === "booting";

  return (
    <div
      hidden={!open}
      className="fixed inset-0 z-40 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Ordinateur portable"
    >
      {/* The room stays there, darker and slightly out of focus. */}
      <div
        className="absolute inset-0 bg-black"
        style={{
          opacity: dimmed ? DIM : 0,
          backdropFilter: dimmed ? "blur(3px)" : "blur(0px)",
          // Fades in each time the window shows up, fades out on leaving.
          animation: `mac-dim-in ${FLY_IN_S}s ease`,
          transition: `opacity ${FLY_OUT_S}s ease, backdrop-filter ${FLY_OUT_S}s ease`,
        }}
      />

      <Canvas
        style={{ position: "absolute", inset: 0 }}
        frameloop={phase === "hidden" ? "never" : flying ? "always" : "demand"}
        dpr={[1, 2]}
        camera={{ fov: 60, near: 0.05, far: 200 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Suspense fallback={null}>
          <StudioEnvironment />
          <Scene
            phase={phase}
            onArrived={onArrived}
            onLeft={onLeft}
            screen={screen}
            scale={scale}
          />
        </Suspense>
      </Canvas>

      <div
        ref={screen}
        className="absolute top-0 left-0 origin-top-left overflow-hidden rounded-t-[14px] bg-black"
        style={{
          width: SCREEN_W,
          height: SCREEN_H,
          visibility: "hidden",
          pointerEvents: flying ? "none" : undefined,
        }}
      >
        {desktopShown && <Desktop apps={apps} scale={scale} />}
        {phase === "flyIn" && !booted && (
          // What the photo shows on the screen; it goes dark on the way.
          // biome-ignore lint/performance/noImgElement: plain static image
          <img
            src="/ui/robot-preview.webp"
            alt=""
            className="absolute inset-0 size-full object-cover"
            style={{
              animation: `mac-screen-off ${FLY_IN_S * 0.7}s ease-in ${FLY_IN_S * 0.2}s both`,
            }}
          />
        )}
        {phase === "booting" && <BootScreen leaving={bootLeaving} />}
      </div>

      {phase !== "flyOut" && (
        <CloseButton onClick={close} className="absolute top-4 right-4 z-10" />
      )}
    </div>
  );
}
