"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const ROWS = 4;
const COLS = 46;
const DX = 0.29;
const DZ = 1.05;
const POP = 0.5; // seconds one candle takes to appear
const UP = new THREE.Color("#17c98b");
const DOWN = new THREE.Color("#ff4d6a");

/** A small seeded generator, so the chart is the same on every visit. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Candle {
  x: number;
  z: number;
  mid: number;
  body: number;
  low: number;
  high: number;
  up: boolean;
  delay: number;
}

function buildCandles(): { candles: Candle[]; top: number } {
  const raw: { r: number; c: number; open: number; close: number; high: number; low: number }[] = [];
  for (let r = 0; r < ROWS; r++) {
    const rand = seeded(11 + r * 7);
    let price = r * 0.25;
    for (let c = 0; c < COLS; c++) {
      const open = price;
      const close = price + (rand() - 0.42) * 0.8 + 0.07;
      raw.push({ r, c, open, close, high: Math.max(open, close) + rand() * 0.35, low: Math.min(open, close) - rand() * 0.35 });
      price = close;
    }
  }
  const lo = Math.min(...raw.map((k) => k.low));
  const hi = Math.max(...raw.map((k) => k.high));
  const k = 3.6 / (hi - lo);
  const y = (v: number) => (v - lo) * k;
  const candles = raw.map((d) => ({
    x: (d.c - (COLS - 1) / 2) * DX,
    z: (d.r - (ROWS - 1) / 2) * DZ,
    mid: y((d.open + d.close) / 2),
    body: Math.max(Math.abs(d.close - d.open) * k, 0.05),
    low: y(d.low),
    high: y(d.high),
    up: d.close >= d.open,
    delay: d.c * 0.034 + d.r * 0.12,
  }));
  return { candles, top: Math.max(...candles.map((c) => c.high)) };
}

const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

function coinTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const fill = g.createRadialGradient(size * 0.38, size * 0.32, 10, size / 2, size / 2, size * 0.7);
  fill.addColorStop(0, "#ffe9a3");
  fill.addColorStop(0.6, "#f5b82e");
  fill.addColorStop(1, "#c98a00");
  g.fillStyle = fill;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "rgba(120,72,0,0.55)";
  g.lineWidth = 8;
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.4, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#7a4a00";
  g.font = "800 150px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("₹", size / 2, size / 2 + 8);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  // Cylinder caps are mapped a quarter turn off; turn the picture back so the symbol stands upright.
  t.center.set(0.5, 0.5);
  t.rotation = Math.PI / 2;
  return t;
}

function Field({ still }: { still: boolean }) {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const wicks = useRef<THREE.InstancedMesh>(null);
  const coin = useRef<THREE.Group>(null);
  const clock = useRef(0);
  const settled = useRef(false);
  const camera = useThree((s) => s.camera);
  const { candles, top } = useMemo(() => buildCandles(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const texture = useMemo(() => coinTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    candles.forEach((c, i) => {
      const colour = c.up ? UP : DOWN;
      bodies.current?.setColorAt(i, colour);
      wicks.current?.setColorAt(i, colour);
    });
    if (bodies.current?.instanceColor) bodies.current.instanceColor.needsUpdate = true;
    if (wicks.current?.instanceColor) wicks.current.instanceColor.needsUpdate = true;
  }, [candles]);

  useFrame((state, dt) => {
    clock.current += Math.min(dt, 0.05);
    const t = still ? 99 : clock.current;
    if (!settled.current && bodies.current && wicks.current) {
      candles.forEach((c, i) => {
        const p = Math.min(Math.max((t - c.delay) / POP, 0), 1);
        const e = p === 0 ? 0.0001 : Math.max(easeOutBack(p), 0.0001);
        dummy.position.set(c.x, c.mid * e, c.z);
        dummy.scale.set(0.19, Math.max(c.body * e, 0.0001), 0.19);
        dummy.updateMatrix();
        bodies.current!.setMatrixAt(i, dummy.matrix);
        dummy.position.set(c.x, ((c.low + c.high) / 2) * e, c.z);
        dummy.scale.set(0.03, Math.max((c.high - c.low) * e, 0.0001), 0.03);
        dummy.updateMatrix();
        wicks.current!.setMatrixAt(i, dummy.matrix);
      });
      bodies.current.instanceMatrix.needsUpdate = true;
      wicks.current.instanceMatrix.needsUpdate = true;
      if (t > 2.6) settled.current = true;
    }
    if (coin.current) {
      const p = Math.min(Math.max((t - 1.5) / 0.9, 0), 1);
      const e = easeOutBack(p);
      coin.current.position.set(0, top + 0.5 + e * 1.0 + Math.sin(clock.current * 1.6) * 0.08, 0);
      coin.current.scale.setScalar(Math.max(e, 0.0001));
      coin.current.rotation.y = clock.current * 1.7;
    }
    const k = 1 - (1 - Math.min(t / 3.4, 1)) ** 3;
    const a = THREE.MathUtils.lerp(-0.8, 0.35, k) + (still ? 0 : Math.sin(clock.current * 0.25) * 0.06);
    const portrait = state.size.width / state.size.height < 0.9;
    const r = THREE.MathUtils.lerp(19, 15.5, k) * (portrait ? 1.55 : 1);
    camera.position.set(Math.sin(a) * r, THREE.MathUtils.lerp(2.5, 6.2, k), Math.cos(a) * r);
    camera.lookAt(0, portrait ? 3.4 : 2.7, 0);
  });

  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, candles.length]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.35} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={wicks} args={[undefined, undefined, candles.length]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <gridHelper args={[26, 40, "#c5d1ec", "#e3eaf7"]} position={[0, -0.01, 0]} />
      <group ref={coin}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.8, 0.8, 0.16, 64]} />
          <meshStandardMaterial attach="material-0" color="#d99a00" metalness={0.5} roughness={0.35} />
          <meshStandardMaterial attach="material-1" map={texture} metalness={0.3} roughness={0.35} />
          <meshStandardMaterial attach="material-2" map={texture} metalness={0.3} roughness={0.35} />
        </mesh>
      </group>
    </>
  );
}

/** The opening scene: a candlestick field grows left to right and a rupee coin appears at the top of the trend. */
export default function SplashScene({ still }: { still: boolean }) {
  return (
    <Canvas dpr={[1, 1.6]} camera={{ fov: 36, position: [-8, 2.2, 15] }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={1.8} />
      <directionalLight position={[6, 10, 6]} intensity={2.4} />
      <pointLight position={[-8, 5, 4]} intensity={50} color="#5b3df5" />
      <Field still={still} />
    </Canvas>
  );
}
