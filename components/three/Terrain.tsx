"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { rupees } from "@/lib/format";
import type { Grid } from "@/lib/types";
import Label from "./Label";

const STEP = 0.46;
const HEIGHT = 3.6;
const RISE = 0.9; // seconds one bar takes to rise
const SPREAD = 1.6; // seconds between the first and last bar starting

const GAIN = new THREE.Color("#17c98b");
const LOSS = new THREE.Color("#ff4d6a");
const NEUTRAL = new THREE.Color("#9db0d8");
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * The valuation landscape as a skyline: one bar per (WACC, terminal growth) pair, as tall as the fair value
 * it produces and coloured by how far it sits from the market price. Bars rise from the centre outward.
 */
export default function Terrain({ grid, price, still }: { grid: Grid; price: number | null; still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  const clock = useRef(0);
  const settled = useRef(false);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  const model = useMemo(() => {
    const rows = grid.rows.length;
    const cols = grid.columns.length;
    const flat = grid.values.flat().filter((v): v is number => v !== null);
    if (price) flat.push(price);
    const lo = Math.min(...flat);
    const hi = Math.max(...flat);
    const scale = (v: number) => 0.12 + ((v - lo) / (hi - lo || 1)) * HEIGHT;
    const bars = grid.values.flatMap((row, r) =>
      row.map((v, c) => {
        if (v === null) return null;
        const x = (c - (cols - 1) / 2) * STEP;
        const z = (r - (rows - 1) / 2) * STEP;
        const gap = price ? v / price - 1 : 0;
        const colour = NEUTRAL.clone().lerp(gap >= 0 ? GAIN : LOSS, Math.min(Math.abs(gap) / 0.45, 1));
        const distance = Math.hypot(x, z) / Math.hypot((cols * STEP) / 2, (rows * STEP) / 2);
        return { x, z, h: scale(v), colour, delay: distance * SPREAD };
      }),
    );
    const [cr, cc] = grid.centre;
    const base = grid.values[cr]?.[cc] ?? null;
    return {
      bars,
      width: cols * STEP,
      depth: rows * STEP,
      priceY: price ? scale(price) : null,
      base: base === null ? null : { x: (cc - (cols - 1) / 2) * STEP, z: (cr - (rows - 1) / 2) * STEP, y: scale(base) },
    };
  }, [grid, price]);

  // Colours are set once per data change; heights are animated every frame while the intro plays.
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    model.bars.forEach((b, i) => m.setColorAt(i, b ? b.colour : NEUTRAL));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    clock.current = 0;
    settled.current = false;
    invalidate();
  }, [model, invalidate]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame((state, dt) => {
    const m = mesh.current;
    const g = group.current;
    if (!m || !g) return;
    clock.current += Math.min(dt, 0.05);
    const t = still ? 99 : clock.current;
    if (!settled.current) {
      model.bars.forEach((b, i) => {
        const p = b ? easeOut(Math.min(Math.max((t - b.delay) / RISE, 0), 1)) : 0;
        const h = b ? Math.max(b.h * p, 0.0001) : 0.0001;
        dummy.position.set(b?.x ?? 0, h / 2, b?.z ?? 0);
        dummy.scale.set(STEP * 0.78, h, STEP * 0.78);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
      if (t >= SPREAD + RISE) settled.current = true;
    }
    // Camera: a slow dolly down from a high angle during the intro, then a gentle drift.
    const k = easeOut(Math.min(t / 3.2, 1));
    // Portrait screens step back and tuck the skyline into the top, above the text.
    const portrait = state.size.width < 640;
    const back = portrait ? 1.3 : 1;
    camera.position.set(
      THREE.MathUtils.lerp(9, 11.5, k) * back,
      THREE.MathUtils.lerp(16, 7.2, k),
      THREE.MathUtils.lerp(13, 12.5, k) * back,
    );
    camera.lookAt(portrait ? 0 : -3.8, portrait ? 0.6 : 0.9, 0);
    g.rotation.y = still ? 0.5 : 0.5 + Math.sin(clock.current * 0.12) * 0.22;
  });

  const bars = model.bars.length;
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, undefined, bars]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.32} metalness={0.25} toneMapped={false} />
      </instancedMesh>
      <gridHelper args={[Math.max(model.width, model.depth) + 4, 28, "#c5d1ec", "#dfe7f6"]} position={[0, -0.01, 0]} />
      {model.priceY !== null && (
        <group position={[0, model.priceY, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[model.width + 0.6, model.depth + 0.6]} />
            <meshBasicMaterial color="#5b3df5" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <Label position={[-model.width / 2 - 0.2, 0.3, model.depth / 2]} text={`Market ${rupees(price)}`} dark={false} />
        </group>
      )}
      {model.base && (
        <group position={[model.base.x, model.base.y, model.base.z]}>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 1.6, 8]} />
            <meshBasicMaterial color="#e8a400" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <sphereGeometry args={[0.1, 20, 20]} />
            <meshBasicMaterial color="#e8a400" toneMapped={false} />
          </mesh>
          <Label position={[0, 2.05, 0]} text={`Model ${rupees(grid.base_fair_value)}`} dark={false} />
        </group>
      )}
    </group>
  );
}
