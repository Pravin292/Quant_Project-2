"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { Fallback } from "./three/Scene";

const SplashScene = dynamic(() => import("./three/SplashScene"), { ssr: false });

const MIN_MS = 3600; // long enough to see the chart grow and the coin appear
const WIPE_S = 0.95;

/**
 * The first thing a visitor sees: a 3D candlestick chart building itself while the real data loads.
 * It is part of the server-rendered page, so it is on screen before any script runs. When the data is
 * ready and the animation has played, an iris closes on it and the site is underneath.
 */
export default function Splash({
  ready,
  still,
  onLeaving,
  onDone,
}: {
  ready: boolean;
  still: boolean;
  onLeaving: () => void;
  onDone: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [skip, setSkip] = useState(false);
  const began = useRef<number | null>(null);
  const readyRef = useRef(ready);
  const skipRef = useRef(skip);
  const left = useRef(false);

  useEffect(() => {
    readyRef.current = ready;
    skipRef.current = skip;
  }, [ready, skip]);

  useEffect(() => {
    let frame = 0;
    const tick = (now: number) => {
      began.current ??= now;
      const elapsed = now - began.current;
      const timed = Math.min(elapsed / MIN_MS, 1);
      // The bar waits at 90% until the data has really arrived.
      setProgress(readyRef.current ? timed : Math.min(timed, 0.9));
      if (readyRef.current && (elapsed >= MIN_MS || skipRef.current) && !left.current) {
        left.current = true;
        setProgress(1);
        setLeaving(true);
        onLeaving();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [onLeaving]);

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label="Loading the TCS valuation"
      className="fixed inset-0 z-100 overflow-hidden bg-linear-to-br from-white via-[#eef2ff] to-[#e3f7ef]"
      initial={false}
      animate={leaving ? { clipPath: "circle(0% at 50% 55%)" } : { clipPath: "circle(150% at 50% 55%)" }}
      transition={{ duration: leaving ? WIPE_S : 0, ease: [0.7, 0, 0.2, 1], delay: leaving ? 0.15 : 0 }}
      onAnimationComplete={() => leaving && onDone()}
    >
      <div className="absolute inset-0">
        <Fallback>
          <SplashScene still={still} />
        </Fallback>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-white/90 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 px-6 pb-12 sm:px-12">
        <div>
          <p className="text-sm font-bold text-(--ink-2)">Tata Consultancy Services</p>
          <p className="text-7xl leading-none font-extrabold tracking-tight text-(--ink) sm:text-9xl">TCS</p>
          <p className="mt-2 text-lg font-bold text-(--brand)">Discounted cash flow valuation</p>
        </div>
        <div className="flex max-w-md items-center gap-4">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-(--line)">
            <div className="h-full rounded-full bg-(--brand)" style={{ width: `${progress * 100}%` }} />
          </div>
          <span className="w-44 text-xs text-(--ink-2)">{ready ? (progress >= 1 ? "Opening" : "Almost there") : "Loading statements and price"}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setSkip(true)}
        className="chip absolute top-5 right-5 bg-white sm:top-8 sm:right-10"
      >
        Skip intro
      </button>
    </motion.div>
  );
}
