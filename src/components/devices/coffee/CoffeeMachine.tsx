"use client";

/*
 * The hot drinks machine of the hall, modelled in code from the photos: the
 * coffee-plant picture on top, the back-lit panel (sugar and 18 drinks, a
 * ring button each), the payment strip with its LCD, the dispensing niche.
 * A drink: the camera goes down to the niche, a cup drops, the machine
 * grinds and pours. The server says whether it was Fatima's favourite
 * (puzzle "cafe"): then the cup drops with her keys in it, no coffee, and
 * the camera looks into it; a click on the keys sends them to the
 * inventory (ItemFlight). Loaded on demand (next/dynamic, ssr: false).
 */
import {
  Canvas,
  type ThreeEvent,
  useFrame,
  useThree,
} from "@react-three/fiber";
import gsap from "gsap";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BackSide,
  FrontSide,
  type Group,
  LatheGeometry,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  type PerspectiveCamera,
  Vector2,
} from "three";
import { checkAnswer } from "@/app/actions/check-answer";
import { loadEnvTexture } from "@/components/three/env-texture";
import { createKeys } from "@/components/three/keys";
import { getPanoQuality, panoUrl } from "@/game/assets";
import { getScene } from "@/game/scenes";
import { resolvePanorama, useGameStore } from "@/game/store";
import { playJingle } from "../../flight/sounds";
import { CloseButton } from "../../ui/CloseButton";
import { type Drink, LEFT_DRINKS, RIGHT_DRINKS } from "./drinks";
import { playBrew, playButton, playCupDrop, playReady } from "./sounds";
import {
  beansTexture,
  brushedTexture,
  createLcd,
  cupTexture,
  disposeSharedTextures,
  drinkTexture,
  type LcdState,
  PANEL,
  panelTexture,
  plantTexture,
  powderTexture,
  ROW_H,
} from "./textures";

type Phase = "intro" | "idle" | "brewing" | "served" | "keys";

/** Camera: eye and the point it looks at (machine frame, meters). */
type Pose = {
  ex: number;
  ey: number;
  ez: number;
  tx: number;
  ty: number;
  tz: number;
};

/* Machine: 0.64 × 1.83 m, front face at z = 0, floor at y = 0. */
const BODY = { left: -0.32, right: 0.32, height: 1.83, depth: 0.62 };
/** The payment strip, on the right. */
const STRIP = { left: 0.14, right: 0.32 };
const NICHE = { left: -0.24, right: 0.06, bottom: 0.56, top: 0.84, depth: 0.2 };
const NICHE_X = (NICHE.left + NICHE.right) / 2;
const TRAY = 0.012;
const CUP = {
  bottom: 0.025,
  top: 0.036,
  height: 0.092,
  x: NICHE_X,
  y: NICHE.bottom + TRAY,
  z: -0.095,
};
const NOZZLE_Y = NICHE.top - 0.04;

function panelPose(): Pose {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const distance = Math.max(0.82, 0.86 / aspect);
  return { ex: 0.03, ey: 1.22, ez: distance, tx: 0.03, ty: 1.2, tz: 0 };
}
function introPose(): Pose {
  const panel = panelPose();
  return { ...panel, ey: 1.12, ez: panel.ez + 1.1, ty: 1.02 };
}
const NICHE_POSE: Pose = {
  ex: NICHE_X,
  ey: 0.86,
  ez: 0.42,
  tx: NICHE_X,
  ty: 0.65,
  tz: -0.08,
};
/** Looking down into the cup. */
const CUP_POSE: Pose = {
  ex: NICHE_X,
  ey: 0.83,
  ez: CUP.z + 0.075,
  tx: NICHE_X,
  ty: CUP.y,
  tz: CUP.z,
};

type Anim = {
  pose: Pose;
  cupY: number;
  cupVisible: boolean;
  /** Height of the drink in the cup (m) */
  level: number;
  stream: boolean;
  drink: Drink | null;
  keys: boolean;
  /** Set to drop the keys into the cup (Machine runs the fall) */
  dropKeys: boolean;
};

/*
 * The keys falling into the cup: a small rigid-body step (gravity, bounces
 * on the bottom losing energy, spin damped by each bounce, sliding kept
 * inside the cup), then they settle into their resting pose. No physics
 * engine: one body, one floor, a round wall.
 */
const KEYS_REST = { x: -0.002, y: 0.005, z: 0, rx: 0.3, ry: 1.25, rz: 0.1 };
type KeysFall = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  wx: number;
  wy: number;
  wz: number;
  bounces: number;
  /** 0 → 1 once it lies still: eases into the resting pose */
  settle: number;
};
const GRAVITY = 9.81;

function startFall(): KeysFall {
  return {
    x: 0.006,
    y: 0.13,
    z: -0.004,
    vx: -0.05,
    vy: -0.2,
    vz: 0.04,
    rx: 1.3,
    ry: 0.2,
    rz: 0.9,
    wx: -7,
    wy: 3,
    wz: -5,
    bounces: 0,
    settle: 0,
  };
}
function restFall(): KeysFall {
  return { ...startFall(), ...KEYS_REST, settle: 1 };
}

/** One step; true when the keys rest. Calls the jingle on impacts. */
function stepFall(f: KeysFall, dt: number): boolean {
  if (f.settle > 0) {
    f.settle = Math.min(1, f.settle + dt / 0.35);
    const t = 1 - (1 - f.settle) ** 3;
    for (const k of ["x", "y", "z", "rx", "ry", "rz"] as const) {
      f[k] += (KEYS_REST[k] - f[k]) * t;
    }
    return f.settle >= 1;
  }
  f.vy -= GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  f.z += f.vz * dt;
  f.rx += f.wx * dt;
  f.ry += f.wy * dt;
  f.rz += f.wz * dt;
  // Round wall: the bunch stays within the cup (radius grows with height).
  const wall = CUP.bottom * 0.35 + (CUP.top - CUP.bottom) * (f.y / CUP.height);
  const r = Math.hypot(f.x, f.z);
  if (r > wall) {
    f.x *= wall / r;
    f.z *= wall / r;
    f.vx *= -0.4;
    f.vz *= -0.4;
  }
  if (f.y <= KEYS_REST.y) {
    f.y = KEYS_REST.y;
    const speed = -f.vy;
    if (f.bounces === 0) playJingle();
    f.bounces += 1;
    if (speed < 0.18 || f.bounces >= 4) {
      f.settle = 0.001;
      return false;
    }
    f.vy = speed * 0.34;
    f.vx *= 0.5;
    f.vz *= 0.5;
    f.wx *= 0.45;
    f.wy *= 0.6;
    f.wz *= 0.45;
  }
  return false;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */

function Box({
  from,
  to,
  color,
  metalness = 0.2,
  roughness = 0.4,
  receive = false,
  finish,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
  metalness?: number;
  roughness?: number;
  receive?: boolean;
  /** Grained paint (bump) or brushed metal (streaks) */
  finish?: "powder" | "brushed";
}) {
  const size = to.map((v, i) => Math.abs(v - from[i])) as [
    number,
    number,
    number,
  ];
  const center = to.map((v, i) => (v + from[i]) / 2) as [
    number,
    number,
    number,
  ];
  return (
    <mesh position={center} receiveShadow={receive} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        metalness={metalness}
        roughness={roughness}
        map={finish === "brushed" ? brushedTexture() : null}
        bumpMap={finish === "powder" ? powderTexture() : null}
        bumpScale={0.6}
        roughnessMap={finish === "powder" ? powderTexture() : null}
      />
    </mesh>
  );
}

/** One ring button of the panel. */
function RingButton({
  x,
  y,
  label,
  onPress,
}: {
  x: number;
  y: number;
  label: string;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const group = useRef<Mesh>(null);
  return (
    <group position={[x, y, 0.004]}>
      <mesh
        ref={group}
        rotation-x={Math.PI / 2}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (group.current) {
            gsap.fromTo(
              group.current.position,
              { z: -0.003 },
              { z: 0, duration: 0.18, ease: "power2.out" },
            );
          }
          onPress();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
        name={label}
      >
        <cylinderGeometry args={[0.0105, 0.0105, 0.005, 28]} />
        <meshStandardMaterial color="#111215" roughness={0.3} />
      </mesh>
      <mesh position-z={0.0026}>
        <torusGeometry args={[0.0095, 0.0018, 10, 32]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive={hovered ? "#ffd892" : "#e8f0ff"}
          emissiveIntensity={hovered ? 1.6 : 0.9}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
}

function Machine({
  anim,
  lcd,
  envUrl,
  canTakeKeys,
  onDrink,
  onSugar,
  onKeys,
}: {
  anim: RefObject<Anim>;
  lcd: ReturnType<typeof createLcd>;
  envUrl: string;
  canTakeKeys: boolean;
  onDrink: (drink: Drink) => void;
  onSugar: (delta: number) => void;
  onKeys: (matrix: number[], vFov: number) => void;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const scene = useThree((s) => s.scene);
  const panel = useMemo(() => panelTexture(), []);
  const plant = useMemo(() => plantTexture(), []);
  const beans = useMemo(() => beansTexture(), []);
  const keys = useMemo(() => createKeys(), []);
  const liquid = useRef<Mesh>(null);
  const liquidMaterial = useRef<MeshStandardMaterial>(null);
  const stream = useRef<Mesh>(null);
  const streamMaterial = useRef<MeshStandardMaterial>(null);
  const cup = useRef<Group>(null);
  const keysGroup = useRef<Group>(null);
  const fall = useRef<KeysFall | null>(null);

  useEffect(() => {
    let alive = true;
    loadEnvTexture(envUrl)
      .then((texture) => {
        if (!alive) return;
        scene.environment = texture;
        scene.environmentIntensity = 0.7;
        keys.setEnvMap(texture);
      })
      .catch(() => {});
    return () => {
      alive = false;
      scene.environment = null;
    };
  }, [envUrl, scene, keys]);

  useEffect(
    () => () => {
      panel.dispose();
      plant.dispose();
      beans.dispose();
      keys.dispose();
      document.body.style.cursor = "";
    },
    [panel, plant, beans, keys],
  );

  const cupGeometry = useMemo(() => {
    const points = [
      new Vector2(0, 0.0015),
      new Vector2(CUP.bottom - 0.002, 0.0015),
      new Vector2(CUP.bottom - 0.001, 0),
      new Vector2(CUP.bottom, 0.002),
      new Vector2(CUP.top, CUP.height),
      new Vector2(CUP.top + 0.0015, CUP.height + 0.0012),
      new Vector2(CUP.top + 0.0006, CUP.height + 0.0024),
    ];
    const geometry = new LatheGeometry(points, 40);
    // v by height (the lathe spreads it by point): the print wraps the wall.
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, Math.min(1, Math.max(0, position.getY(i) / CUP.height)));
    }
    uv.needsUpdate = true;
    return geometry;
  }, []);
  useEffect(() => () => cupGeometry.dispose(), [cupGeometry]);

  useFrame((_, delta) => {
    const a = anim.current;
    if (!a) return;
    if (a.dropKeys) {
      a.dropKeys = false;
      fall.current = startFall();
    }
    if (fall.current && keysGroup.current) {
      if (stepFall(fall.current, Math.min(delta, 1 / 30))) fall.current = null;
      const f = fall.current ?? restFall();
      keysGroup.current.position.set(f.x, f.y, f.z);
      keysGroup.current.rotation.set(f.rx, f.ry, f.rz);
    }
    const { pose } = a;
    camera.position.set(pose.ex, pose.ey, pose.ez);
    camera.lookAt(pose.tx, pose.ty, pose.tz);
    if (cup.current) {
      cup.current.visible = a.cupVisible;
      cup.current.position.y = a.cupY;
    }
    keys.root.visible = a.keys;
    if (liquid.current && a.drink) {
      const visible = a.level > 0.001;
      liquid.current.visible = visible;
      const t = Math.min(1, a.level / CUP.height);
      const radius = (CUP.bottom + (CUP.top - CUP.bottom) * t) * 0.97;
      liquid.current.scale.set(radius, radius, 1);
      liquid.current.position.y = a.level + 0.002;
      const material = liquidMaterial.current;
      const map = drinkTexture(a.drink);
      if (material && material.map !== map) {
        material.map = map;
        material.needsUpdate = true;
      }
    }
    if (stream.current) {
      stream.current.visible = a.stream;
      const bottom = a.cupY + a.level;
      const length = Math.max(0.001, NOZZLE_Y - bottom);
      stream.current.scale.y = length;
      stream.current.position.y = bottom + length / 2;
      if (a.drink) streamMaterial.current?.color.set(a.drink.color);
    }
  });

  const takeKeys = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!canTakeKeys) return;
    keys.root.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    const matrix = new Matrix4().multiplyMatrices(
      camera.matrixWorldInverse,
      keys.root.matrixWorld,
    );
    document.body.style.cursor = "";
    onKeys(matrix.toArray(), camera.fov);
  };

  const black = "#16171b";
  const chrome = {
    color: "#c9ccd2",
    metalness: 1,
    roughness: 0.22,
    finish: "brushed" as const,
  };
  const frameZ = 0.006;

  return (
    <group>
      <hemisphereLight args={["#fff6e6", "#2a2622", 0.55]} />
      <directionalLight position={[0.6, 3, 2.2]} intensity={1.1} />
      {/* Body: behind the niche, and its sides up to the front plates */}
      <Box
        from={[BODY.left, 0, -BODY.depth]}
        to={[BODY.right, BODY.height, -NICHE.depth - 0.01]}
        color={black}
        finish="powder"
      />
      <Box
        from={[BODY.left, 0, -NICHE.depth - 0.01]}
        to={[BODY.left + 0.02, BODY.height, -0.02]}
        color={black}
        finish="powder"
      />
      <Box
        from={[BODY.right - 0.02, 0, -NICHE.depth - 0.01]}
        to={[BODY.right, BODY.height, -0.02]}
        color={black}
        finish="powder"
      />
      <Box
        from={[BODY.left, BODY.height - 0.02, -NICHE.depth - 0.01]}
        to={[BODY.right, BODY.height, -0.02]}
        color={black}
        finish="powder"
      />
      {/* Front plates around the niche */}
      <Box
        from={[BODY.left, 0, -0.02]}
        to={[STRIP.left, NICHE.bottom, 0]}
        color={black}
        finish="powder"
        roughness={0.3}
      />
      <Box
        from={[BODY.left, NICHE.top, -0.02]}
        to={[STRIP.left, BODY.height, 0]}
        color={black}
        finish="powder"
        roughness={0.3}
      />
      <Box
        from={[BODY.left, NICHE.bottom, -0.02]}
        to={[NICHE.left, NICHE.top, 0]}
        color={black}
        finish="powder"
        roughness={0.3}
      />
      <Box
        from={[NICHE.right, NICHE.bottom, -0.02]}
        to={[STRIP.left, NICHE.top, 0]}
        color={black}
        finish="powder"
        roughness={0.3}
      />
      {/* Payment strip */}
      <Box
        from={[STRIP.left, 0, -0.02]}
        to={[STRIP.right, BODY.height, 0.004]}
        color="#9a9ea5"
        metalness={0.7}
        roughness={0.35}
        finish="brushed"
      />
      {/* LCD */}
      <mesh position={[0.23, 1.45, 0.0055]}>
        <planeGeometry args={[0.12, 0.05]} />
        <meshBasicMaterial map={lcd.texture} toneMapped={false} />
      </mesh>
      <Box
        from={[0.162, 1.415, 0.003]}
        to={[0.298, 1.485, 0.005]}
        color="#1a1b1f"
      />
      {/* Coin slot, card reader, coin return */}
      <Box
        from={[0.2, 1.3, 0.004]}
        to={[0.26, 1.36, 0.014]}
        color="#2b2d31"
        metalness={0.6}
      />
      <Box
        from={[0.226, 1.32, 0.014]}
        to={[0.234, 1.345, 0.016]}
        color="#050505"
      />
      <Box
        from={[0.19, 1.14, 0.004]}
        to={[0.27, 1.25, 0.02]}
        color="#222428"
        metalness={0.4}
      />
      <mesh position={[0.23, 1.205, 0.0205]}>
        <planeGeometry args={[0.05, 0.03]} />
        <meshBasicMaterial color="#5fb0e0" toneMapped={false} />
      </mesh>
      <Box
        from={[0.205, 0.92, 0.004]}
        to={[0.255, 0.98, 0.016]}
        color="#2b2d31"
        metalness={0.6}
      />
      <Box
        from={[0.205, 0.5, 0.004]}
        to={[0.255, 0.58, 0.03]}
        color="#2b2d31"
        metalness={0.6}
      />

      {/* Coffee-plant picture, lit, in a green glowing frame */}
      <mesh position={[-0.085, 1.615, 0.002]}>
        <planeGeometry args={[0.39, 0.31]} />
        <meshStandardMaterial
          color="#1a4a24"
          emissive="#2ee06f"
          emissiveIntensity={0.6}
        />
      </mesh>
      <mesh position={[-0.085, 1.615, 0.004]}>
        <planeGeometry args={[0.37, 0.29]} />
        <meshBasicMaterial map={plant} toneMapped={false} />
      </mesh>
      {/* Beans picture at the bottom */}
      <mesh position={[-0.085, 0.2, 0.002]}>
        <planeGeometry args={[0.36, 0.26]} />
        <meshBasicMaterial map={beans} toneMapped={false} />
      </mesh>

      {/* Drinks panel and its buttons */}
      <mesh
        position={[
          (PANEL.left + PANEL.right) / 2,
          (PANEL.top + PANEL.bottom) / 2,
          0.002,
        ]}
      >
        <planeGeometry
          args={[PANEL.right - PANEL.left, PANEL.top - PANEL.bottom]}
        />
        <meshBasicMaterial map={panel} toneMapped={false} />
      </mesh>
      <RingButton
        x={PANEL.buttons[0]}
        y={PANEL.top - ROW_H / 2}
        label="Moins de sucre"
        onPress={() => onSugar(-1)}
      />
      <RingButton
        x={PANEL.buttons[1]}
        y={PANEL.top - ROW_H / 2}
        label="Plus de sucre"
        onPress={() => onSugar(1)}
      />
      {[LEFT_DRINKS, RIGHT_DRINKS].map((column, side) =>
        column.map((drink, row) => (
          <RingButton
            key={drink.id}
            x={PANEL.buttons[side]}
            y={PANEL.top - ROW_H * (row + 1.5)}
            label={drink.name}
            onPress={() => onDrink(drink)}
          />
        )),
      )}
      {/* Chrome frame around panel and niche */}
      <Box
        from={[NICHE.left - 0.02, NICHE.bottom - 0.02, 0]}
        to={[NICHE.left - 0.012, PANEL.top + 0.02, frameZ]}
        {...chrome}
      />
      <Box
        from={[NICHE.right + 0.012, NICHE.bottom - 0.02, 0]}
        to={[NICHE.right + 0.02, PANEL.top + 0.02, frameZ]}
        {...chrome}
      />
      <Box
        from={[NICHE.left - 0.02, PANEL.top + 0.012, 0]}
        to={[NICHE.right + 0.02, PANEL.top + 0.02, frameZ]}
        {...chrome}
      />
      <Box
        from={[NICHE.left - 0.02, NICHE.bottom - 0.02, 0]}
        to={[NICHE.right + 0.02, NICHE.bottom - 0.012, frameZ]}
        {...chrome}
      />

      {/* Niche: walls, ceiling, nozzle, drip tray */}
      <Box
        from={[NICHE.left, NICHE.bottom, -NICHE.depth - 0.01]}
        to={[NICHE.right, NICHE.top, -NICHE.depth]}
        color="#2c2d31"
        roughness={0.55}
        receive
      />
      <Box
        from={[NICHE.left - 0.005, NICHE.bottom, -NICHE.depth]}
        to={[NICHE.left, NICHE.top, 0]}
        color="#2c2d31"
        receive
      />
      <Box
        from={[NICHE.right, NICHE.bottom, -NICHE.depth]}
        to={[NICHE.right + 0.005, NICHE.top, 0]}
        color="#2c2d31"
        receive
      />
      <Box
        from={[NICHE.left, NICHE.top, -NICHE.depth]}
        to={[NICHE.right, NICHE.top + 0.005, 0]}
        color="#3a3b40"
      />
      <mesh position={[CUP.x, NOZZLE_Y + 0.02, CUP.z]}>
        <cylinderGeometry args={[0.009, 0.006, 0.04, 16]} />
        <meshStandardMaterial color="#c9ccd2" metalness={1} roughness={0.22} />
      </mesh>
      <Box
        from={[NICHE.left, NICHE.bottom, -NICHE.depth]}
        to={[NICHE.right, NICHE.bottom + TRAY, -0.005]}
        color="#5b5e64"
        metalness={0.8}
        roughness={0.35}
        receive
      />
      {Array.from({ length: 9 }, (_, i) => (
        <mesh
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed slots
          key={i}
          position={[
            NICHE.left + 0.03 + i * 0.03,
            NICHE.bottom + TRAY + 0.0005,
            -NICHE.depth / 2,
          ]}
          rotation-x={-Math.PI / 2}
          receiveShadow
        >
          <planeGeometry args={[0.012, NICHE.depth - 0.03]} />
          <meshStandardMaterial color="#1b1c20" />
        </mesh>
      ))}
      <pointLight
        position={[NICHE_X, NICHE.top - 0.015, -0.06]}
        intensity={0.12}
        distance={0.6}
        decay={2}
        color="#fff1d8"
        castShadow
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.002}
      />

      {/* Cup, the drink in it, the stream, and maybe the keys */}
      <group ref={cup} position={[CUP.x, CUP.y, CUP.z]}>
        {/* Printed outside, plain paper inside */}
        <mesh geometry={cupGeometry} castShadow receiveShadow>
          <meshStandardMaterial
            map={cupTexture()}
            roughness={0.65}
            side={FrontSide}
          />
        </mesh>
        <mesh geometry={cupGeometry} receiveShadow>
          <meshStandardMaterial
            color="#e6dfd2"
            roughness={0.7}
            side={BackSide}
          />
        </mesh>
        <mesh ref={liquid} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[1, 32]} />
          <meshStandardMaterial
            ref={liquidMaterial}
            color="#b9b2a8"
            roughness={0.55}
            envMapIntensity={0.4}
          />
        </mesh>
        {/* The bunch (~10 cm) leans in the bottom of the cup, centred. */}
        <group
          ref={keysGroup}
          position={[KEYS_REST.x, KEYS_REST.y, KEYS_REST.z]}
          rotation={[KEYS_REST.rx, KEYS_REST.ry, KEYS_REST.rz]}
          scale={0.37}
        >
          <primitive
            object={keys.root}
            position={[-0.018, 0, -0.002]}
            onClick={takeKeys}
            onPointerOver={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              if (!canTakeKeys) return;
              keys.setHovered(true);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              keys.setHovered(false);
              document.body.style.cursor = "";
            }}
          />
        </group>
      </group>
      <mesh ref={stream} position={[CUP.x, NOZZLE_Y, CUP.z]}>
        <cylinderGeometry args={[0.0022, 0.0022, 1, 10]} />
        <meshStandardMaterial ref={streamMaterial} roughness={0.15} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */

export default function CoffeeMachine() {
  const close = useGameStore((s) => s.closeDevice);
  const startFlight = useGameStore((s) => s.startFlight);
  const keysWaiting = useGameStore(
    (s) =>
      s.flags.includes("cles-tombees") && !s.pickedUp.includes("cles-bureau"),
  );
  const envUrl = useMemo(() => {
    const state = useGameStore.getState();
    return panoUrl(
      resolvePanorama(getScene(state.sceneId), state),
      getPanoQuality(),
    );
  }, []);
  const [phase, setPhase] = useState<Phase>(keysWaiting ? "keys" : "intro");
  const [served, setServed] = useState<Drink | null>(null);
  const [current, setCurrent] = useState<Drink | null>(null);
  const [sugar, setSugar] = useState(3);
  const [failed, setFailed] = useState(false);
  const lcd = useMemo(() => createLcd(), []);
  const anim = useRef<Anim>({
    pose: keysWaiting ? { ...CUP_POSE } : introPose(),
    cupY: CUP.y,
    cupVisible: keysWaiting,
    level: 0,
    stream: false,
    drink: null,
    keys: keysWaiting,
    dropKeys: false,
  });
  const alive = useRef(true);
  const stopSound = useRef<() => void>(() => {});

  useEffect(() => {
    alive.current = true;
    const a = anim.current;
    return () => {
      alive.current = false;
      gsap.killTweensOf(a);
      gsap.killTweensOf(a.pose);
      stopSound.current();
      lcd.texture.dispose();
      disposeSharedTextures();
    };
  }, [lcd]);

  // Opening: from a step back to the panel.
  useEffect(() => {
    if (phase !== "intro") return;
    gsap.to(anim.current.pose, {
      ...panelPose(),
      duration: 1.1,
      ease: "power2.inOut",
      onComplete: () => {
        if (alive.current) setPhase("idle");
      },
    });
  }, [phase]);

  useEffect(() => {
    const lines: LcdState["lines"] =
      phase === "brewing"
        ? ["PRÉPARATION", (current?.name ?? "").toUpperCase().slice(0, 20)]
        : phase === "served"
          ? ["RETIREZ VOTRE", "BOISSON"]
          : phase === "keys"
            ? ["RETIREZ VOTRE", "GOBELET"]
            : failed
              ? ["HORS SERVICE", "RÉESSAYEZ"]
              : ["CHOISIR LA", "BOISSON"];
    lcd.draw({ lines, sugar });
  }, [phase, sugar, current, failed, lcd]);

  const tweenPose = useCallback(
    (pose: Pose, duration: number) =>
      gsap.to(anim.current.pose, { ...pose, duration, ease: "power2.inOut" }),
    [],
  );

  const onSugar = useCallback(
    (delta: number) => {
      if (phase !== "idle") return;
      playButton();
      setSugar((s) => Math.max(0, Math.min(5, s + delta)));
    },
    [phase],
  );

  const onDrink = useCallback(
    async (drink: Drink) => {
      if (phase !== "idle") return;
      playButton();
      setFailed(false);
      setCurrent(drink);
      setPhase("brewing");
      const a = anim.current;
      a.drink = drink;
      a.level = 0;
      a.keys = false;
      a.cupVisible = false;
      const answer = checkAnswer({ puzzleId: "cafe", answer: drink.id }).catch(
        () => null,
      );
      await tweenPose(NICHE_POSE, 1.1);
      const result = await answer;
      if (!alive.current) return;
      if (!result) {
        setFailed(true);
        setPhase("idle");
        tweenPose(panelPose(), 0.9);
        return;
      }
      const store = useGameStore.getState();
      const keys = result.ok && !store.pickedUp.includes("cles-bureau");
      if (keys) store.setFlags(result.unlock);
      // The cup drops from the dispenser onto the grid.
      a.keys = false;
      a.cupY = CUP.y + 0.2;
      a.cupVisible = true;
      playCupDrop(0.25);
      await gsap.to(a, { cupY: CUP.y, duration: 0.55, ease: "bounce.out" });
      if (!alive.current) return;
      if (keys) {
        // No coffee: look into the cup, then the keys drop into it.
        await tweenPose(CUP_POSE, 1.1);
        if (!alive.current) return;
        a.keys = true;
        a.dropKeys = true;
        await wait(1100);
        if (!alive.current) return;
        playReady();
        setPhase("keys");
        return;
      }
      const pourS = 3.2;
      stopSound.current = playBrew(pourS, drink.grind);
      if (drink.grind) await wait(1400);
      if (!alive.current) return;
      a.stream = true;
      await gsap.to(a, { level: CUP.height * 0.78, duration: pourS - 0.2 });
      a.stream = false;
      if (!alive.current) return;
      playReady();
      setServed(drink);
      setPhase("served");
      // A look at what was poured.
      tweenPose(CUP_POSE, 1.1);
    },
    [phase, tweenPose],
  );

  const takeDrink = () => {
    const a = anim.current;
    gsap.to(a, {
      cupY: CUP.y + 0.01,
      duration: 0.25,
      onComplete: () => {
        a.cupVisible = false;
        a.level = 0;
      },
    });
    setServed(null);
    setPhase("idle");
    tweenPose(panelPose(), 1);
  };

  const onKeys = (matrix: number[], vFov: number) => {
    anim.current.keys = false;
    startFlight({ itemId: "cles-bureau", matrix, vFov, envUrl });
    close();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Machine à café"
      className="fixed inset-0 z-40 bg-[radial-gradient(ellipse_at_center,#1d2128_0%,#07090c_75%)]"
    >
      <Canvas
        flat
        shadows
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.01, far: 20 }}
        gl={{ antialias: true, alpha: true }}
        style={{ position: "absolute", inset: 0 }}
      >
        <Machine
          anim={anim}
          lcd={lcd}
          envUrl={envUrl}
          canTakeKeys={phase === "keys"}
          onDrink={onDrink}
          onSugar={onSugar}
          onKeys={onKeys}
        />
      </Canvas>

      {/* The panel, for the keyboard and screen readers */}
      <ul className="sr-only">
        {[...LEFT_DRINKS, ...RIGHT_DRINKS].map((drink) => (
          <li key={drink.id}>
            <button
              type="button"
              disabled={phase !== "idle"}
              onClick={() => onDrink(drink)}
            >
              {drink.name}
            </button>
          </li>
        ))}
      </ul>

      <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center px-4">
        {phase === "idle" && (
          <p className="panel-glass px-5 py-2.5 text-[15px] text-cream">
            {failed
              ? "La machine ne répond pas… Réessayez."
              : "Choisissez une boisson sur le panneau."}
          </p>
        )}
        {phase === "served" && served && (
          <div className="panel pointer-events-auto flex max-w-[620px] flex-col items-center gap-3 px-7 py-5 text-center">
            <p className="font-display text-2xl font-semibold">{served.name}</p>
            <p className="text-[17px] leading-snug">
              Servi bien chaud. Ce n'est qu'une boisson : rien d'autre dans le
              gobelet.
            </p>
            <button
              type="button"
              onClick={takeDrink}
              className="cursor-pointer rounded-xl bg-gold px-6 py-2.5 font-display text-lg font-bold text-night hover:bg-cream"
            >
              Reprendre le gobelet
            </button>
          </div>
        )}
        {phase === "keys" && (
          <div className="panel max-w-[620px] px-7 py-5 text-center">
            <p className="text-[17px] leading-snug">
              Pas une goutte de café… mais un trousseau de clés est tombé au
              fond du gobelet ! Cliquez dessus pour le prendre.
            </p>
          </div>
        )}
      </div>
      <CloseButton onClick={close} className="absolute top-4 right-4" />
    </div>
  );
}
