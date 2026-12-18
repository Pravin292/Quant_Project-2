"use client";

import { useMemo } from "react";
import { BoxGeometry, EdgesGeometry } from "three";

import { rupees } from "@/lib/format";
import Label from "./Label";
import Scene, { usePalette } from "./Scene";

const HEIGHT = 3.6; // scene units for the tallest value

function Tower({ fair, price, low, high, top }: Props & { top: number }) {
  const p = usePalette();
  const s = HEIGHT / top;
  const edges = useMemo(() => (low !== null && high !== null ? new EdgesGeometry(new BoxGeometry(1.7, (high - low) * s, 1.7)) : null), [low, high, s]);
  const gain = price !== null && fair >= price;
  const gap = price === null ? null : { y: ((fair + price) / 2) * s, h: Math.abs(fair - price) * s };
  return (
    <group position={[0, -0.4, 0]} scale={1.45}>
      <gridHelper args={[6, 12, p.line, p.line]} />
      {low !== null && high !== null && edges && (
        <group position={[0, ((low + high) / 2) * s, 0]}>
          <mesh>
            <boxGeometry args={[1.7, (high - low) * s, 1.7]} />
            <meshStandardMaterial color={p.neutral} transparent opacity={0.16} depthWrite={false} />
          </mesh>
          <lineSegments geometry={edges}>
            <lineBasicMaterial color={p.neutral} />
          </lineSegments>
        </group>
      )}
      {gap && gap.h > 0.001 && (
        <mesh position={[0, gap.y, 0]}>
          <boxGeometry args={[0.14, gap.h, 0.14]} />
          <meshStandardMaterial color={gain ? p.above : p.below} emissive={gain ? p.above : p.below} emissiveIntensity={0.5} />
        </mesh>
      )}
      {price !== null && (
        <mesh position={[0, price * s, 0]}>
          <cylinderGeometry args={[1.25, 1.25, 0.06, 48]} />
          <meshStandardMaterial color={"#6f82ad"} />
        </mesh>
      )}
      <mesh position={[0, fair * s, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.08, 48]} />
        <meshStandardMaterial color={"#f5b82e"} emissive="#f5b82e" emissiveIntensity={0.35} />
      </mesh>
      <Label position={[-2.6, fair * s, 0]} text={`Model ${rupees(fair)}`} dark={false} />
      {price !== null && <Label position={[-2.6, price * s, 0]} text={`Market ${rupees(price)}`} dark={false} />}
      {high !== null && <Label position={[1.9, high * s, 0]} text={`52w high ${rupees(high)}`} dark={false} />}
      {low !== null && <Label position={[1.9, low * s, 0]} text={`52w low ${rupees(low)}`} dark={false} />}
    </group>
  );
}

interface Props {
  fair: number;
  price: number | null;
  low: number | null;
  high: number | null;
}

/** Model value, market price and the 52-week range as one 3D column: the gap between the two discs is the upside. */
export default function RangeTower(props: Props) {
  const top = Math.max(props.fair, props.price ?? 0, props.high ?? 0) * 1.12;
  const label = `3D chart. Model value ${Math.round(props.fair)} rupees${props.price !== null ? `, market price ${Math.round(props.price)} rupees` : ""}.`;
  return (
    <Scene label={label} height={340}>
      <Tower {...props} top={top} />
    </Scene>
  );
}
