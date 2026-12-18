"use client";

import { Canvas } from "@react-three/fiber";

import type { Grid } from "@/lib/types";
import Terrain from "./Terrain";

/** The full-screen canvas behind the opening. */
export default function Skyline({
  grid,
  price,
  still,
}: {
  grid: Grid;
  price: number | null;
  still: boolean;
}) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 36, position: [8, 12, 11] }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={1.7} />
      <directionalLight position={[6, 10, 5]} intensity={2.2} />
      <pointLight position={[-6, 4, -4]} intensity={40} color="#5b3df5" />
      <Terrain grid={grid} price={price} still={still} />
    </Canvas>
  );
}
