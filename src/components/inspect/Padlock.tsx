"use client";

/*
 * 3D combination padlock, built from Three.js primitives. Loaded on demand by
 * CodeModal so three.js stays out of the initial bundle.
 */
import {
  Environment,
  Lightformer,
  RoundedBox,
  useCursor,
} from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import {
  CanvasTexture,
  type Group,
  MathUtils,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

const DIGITS = 9;
const STEP = (Math.PI * 2) / DIGITS;
const PIXELS_PER_DIGIT = 40;
const CLICK_TOLERANCE_PX = 5;

const WHEEL_RADIUS = 0.6;
const WHEEL_WIDTH = 0.46;
const WHEEL_SPACING = 0.52;
const BODY = { height: 1.8, depth: 0.8 };
const SHACKLE = { radius: 0.72, tube: 0.14 };

const STEEL = "#c3c8ca";
const DARK = "#15191a";
const GOLD = "#cfae68";

function createTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Fine horizontal scratches, light on light. */
const brushed = createTexture(512, 512, (ctx) => {
  ctx.fillStyle = "#d8d8d8";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    const shade = Math.random() < 0.5 ? 255 : 120;
    ctx.fillStyle = `rgb(${shade} ${shade} ${shade} / ${Math.random() * 0.22})`;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const length = 80 + Math.random() * 300;
    ctx.fillRect(x, y, length, 1);
    ctx.fillRect(x - 512, y, length, 1); // wraps around, no visible seam
  }
});

/*
 * Digits 1 to 9 around a wheel. The cylinder lies on its side, so on the
 * canvas "up" for the player is left: digits are drawn turned by -90°.
 */
const digits = createTexture(2304, 256, (ctx) => {
  ctx.fillStyle = "#e4e6e6";
  ctx.fillRect(0, 0, 2304, 256);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = `rgb(90 95 95 / ${Math.random() * 0.12})`;
    ctx.fillRect(0, Math.random() * 256, 2304, 1);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 190px Helvetica, Arial, sans-serif";
  for (let i = 0; i < DIGITS; i++) {
    ctx.fillStyle = "#8b9090";
    ctx.fillRect(i * 256 - 3, 0, 6, 256);
    ctx.save();
    ctx.translate((i + 0.5) * 256, 128);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = DARK;
    ctx.fillText(String(i + 1), 0, 8);
    ctx.restore();
  }
});
digits.colorSpace = SRGBColorSpace;

/** `turn` counts digits without wrapping: 0 shows 1, 8 shows 9, 9 shows 1. */
const turnToDigit = (turn: number) =>
  MathUtils.euclideanModulo(turn, DIGITS) + 1;
const turnToAngle = (turn: number) => -(turn + 0.5) * STEP;

function Wheel({
  x,
  digit,
  focused,
  onChange,
}: {
  x: number;
  digit: number;
  focused: boolean;
  onChange: (digit: number) => void;
}) {
  const ref = useRef<Group>(null);
  const [initialTurn] = useState(digit - 1);
  const turn = useRef(initialTurn);
  const drag = useRef<{ y: number; turn: number; moved: boolean } | null>(null);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered, "grab");

  const settle = (next: number) => {
    turn.current = next;
    if (!ref.current) return;
    gsap.to(ref.current.rotation, {
      x: turnToAngle(next),
      duration: 0.35,
      ease: "back.out(1.6)",
      overwrite: true,
    });
  };

  // The keyboard changed the digit: take the shortest way there.
  useEffect(() => {
    const delta = digit - turnToDigit(turn.current);
    if (delta === 0 || drag.current) return;
    settle(
      turn.current +
        MathUtils.euclideanModulo(delta + (DIGITS - 1) / 2, DIGITS) -
        (DIGITS - 1) / 2,
    );
  });

  useEffect(() => {
    const rotation = ref.current?.rotation;
    return () => {
      if (rotation) gsap.killTweensOf(rotation);
    };
  }, []);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, turn: turn.current, moved: false };
  };
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!drag.current || !ref.current) return;
    const dy = drag.current.y - e.clientY;
    if (Math.abs(dy) > CLICK_TOLERANCE_PX) drag.current.moved = true;
    if (!drag.current.moved) return;
    gsap.killTweensOf(ref.current.rotation);
    turn.current = drag.current.turn + dy / PIXELS_PER_DIGIT;
    ref.current.rotation.x = turnToAngle(turn.current);
  };
  const onPointerEnd = (e: ThreeEvent<PointerEvent>) => {
    if (!drag.current) return;
    const clicked = e.type === "pointerup" && !drag.current.moved;
    const next = Math.round(turn.current) + (clicked ? 1 : 0);
    drag.current = null;
    settle(next);
    onChange(turnToDigit(next));
  };

  return (
    <group
      ref={ref}
      position={[x, 0, 0]}
      rotation={[turnToAngle(initialTurn), 0, 0]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <mesh rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry
          args={[WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 72]}
        />
        <meshStandardMaterial
          map={digits}
          metalness={0.75}
          roughness={0.38}
          emissive={GOLD}
          emissiveMap={digits}
          emissiveIntensity={focused ? 0.3 : hovered ? 0.12 : 0}
        />
      </mesh>
    </group>
  );
}

function Shackle({ opened }: { opened: boolean }) {
  const ref = useRef<Group>(null);

  useEffect(() => {
    if (!opened || !ref.current) return;
    const timeline = gsap
      .timeline()
      .to(ref.current.position, {
        y: BODY.height / 2 + 0.42,
        duration: 0.35,
        ease: "back.out(2)",
      })
      .to(ref.current.rotation, {
        y: -0.7,
        duration: 0.45,
        ease: "power2.out",
      });
    return () => {
      timeline.kill();
    };
  }, [opened]);

  const { radius, tube } = SHACKLE;
  const steel = (
    <meshStandardMaterial color={STEEL} metalness={1} roughness={0.18} />
  );
  // Origin on the left leg: the shackle swings around it once released.
  return (
    <group ref={ref} position={[-radius, BODY.height / 2, 0]}>
      <mesh position={[radius, 0.45, 0]}>
        <torusGeometry args={[radius, tube, 24, 64, Math.PI]} />
        {steel}
      </mesh>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[tube, tube, 1, 32]} />
        {steel}
      </mesh>
      <mesh position={[radius * 2, 0.1, 0]}>
        <cylinderGeometry args={[tube, tube, 0.7, 32]} />
        {steel}
      </mesh>
    </group>
  );
}

function Lock({ value, focusedWheel, opened, onChange }: PadlockProps) {
  const ref = useRef<Group>(null);
  const wheelsWidth = value.length * WHEEL_SPACING;
  const front = BODY.depth / 2;

  // Leans slightly towards the pointer, to show the volume.
  useFrame(({ pointer }, delta) => {
    if (!ref.current) return;
    const { rotation } = ref.current;
    rotation.y = MathUtils.damp(rotation.y, pointer.x * 0.35, 4, delta);
    rotation.x = MathUtils.damp(rotation.x, 0.08 - pointer.y * 0.2, 4, delta);
  });

  return (
    <group ref={ref} position={[0, -0.8, 0]} rotation={[0.08, -0.4, 0]}>
      <Shackle opened={opened} />
      <RoundedBox
        args={[wheelsWidth + 0.64, BODY.height, BODY.depth]}
        radius={0.16}
        smoothness={8}
      >
        <meshStandardMaterial
          color={STEEL}
          map={brushed}
          roughnessMap={brushed}
          bumpMap={brushed}
          bumpScale={0.15}
          metalness={1}
          roughness={0.45}
        />
      </RoundedBox>
      {/* Dark window the wheels come out of */}
      <RoundedBox
        args={[wheelsWidth + 0.12, 1.06, 0.06]}
        radius={0.03}
        position={[0, 0, front]}
      >
        <meshStandardMaterial color={DARK} metalness={0.6} roughness={0.5} />
      </RoundedBox>
      {/* Marks showing which row is read */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * (wheelsWidth / 2 + 0.16), 0, front + 0.005]}
        >
          <boxGeometry args={[0.12, 0.05, 0.03]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
        </mesh>
      ))}
      {[...value].map((digit, index) => (
        <Wheel
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed wheel positions
          key={index}
          x={(index - (value.length - 1) / 2) * WHEEL_SPACING}
          digit={Number(digit)}
          focused={focusedWheel === index}
          onChange={(next) => onChange(index, next)}
        />
      ))}
    </group>
  );
}

type PadlockProps = {
  /** One digit (1 to 9) per wheel */
  value: string;
  focusedWheel: number | null;
  opened: boolean;
  onChange: (wheel: number, digit: number) => void;
};

export default function Padlock(props: PadlockProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 7.2], fov: 32 }}
      style={{ touchAction: "none" }}
      aria-hidden="true"
    >
      <Lock {...props} />
      <directionalLight position={[2, 4, 5]} intensity={1.2} />
      {/* Studio reflections, generated locally (no HDR to download) */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#39443f"]} />
        <Lightformer position={[0, 5, 2]} scale={[8, 3, 1]} intensity={3} />
        <Lightformer position={[-5, 1, 3]} scale={[2, 6, 1]} intensity={2.5} />
        <Lightformer
          position={[5, 0, 3]}
          scale={[2, 6, 1]}
          intensity={1.5}
          color={GOLD}
        />
        {/* Behind the camera: what the flat front of the body reflects */}
        <Lightformer position={[0, 1, 7]} scale={[14, 10, 1]} intensity={0.9} />
      </Environment>
    </Canvas>
  );
}
