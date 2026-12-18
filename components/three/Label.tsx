"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

/** Text drawn on a sprite, so it always faces the camera and lives inside the 3D scene. */
export default function Label({
  position,
  text,
  dark,
}: {
  position: [number, number, number];
  text: string;
  dark: boolean;
}) {
  const { texture, ratio } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const draw = canvas.getContext("2d")!;
    const font = "600 44px system-ui, sans-serif";
    draw.font = font;
    canvas.width = Math.ceil(draw.measureText(text).width) + 40;
    canvas.height = 72;
    draw.font = font; // resizing the canvas resets the context
    draw.fillStyle = dark ? "rgba(11,27,58,0.92)" : "rgba(255,255,255,0.96)";
    draw.beginPath();
    draw.roundRect(0, 0, canvas.width, canvas.height, 18);
    draw.fill();
    draw.fillStyle = dark ? "#ffffff" : "#0b1b3a";
    draw.textBaseline = "middle";
    draw.fillText(text, 20, 38);
    if (!dark) {
      draw.strokeStyle = "#c9d4ec";
      draw.lineWidth = 3;
      draw.beginPath();
      draw.roundRect(1.5, 1.5, canvas.width - 3, canvas.height - 3, 17);
      draw.stroke();
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return { texture: t, ratio: canvas.width / canvas.height };
  }, [text, dark]);
  useEffect(() => () => texture.dispose(), [texture]);
  const height = 0.42;
  return (
    <sprite position={position} scale={[height * ratio, height, 1]} renderOrder={10}>
      <spriteMaterial map={texture} depthTest={false} transparent toneMapped={false} />
    </sprite>
  );
}
