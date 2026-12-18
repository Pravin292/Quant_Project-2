"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronDown } from "lucide-react";
import dynamic from "next/dynamic";

import { useApi } from "@/lib/api";
import { day, rupees, signedPct } from "@/lib/format";
import type { Defaults, Grid, Valuation } from "@/lib/types";
import { Fallback } from "./three/Scene";
import BlurText from "./reactbits/BlurText";
import CountUp from "./reactbits/CountUp";

const Skyline = dynamic(() => import("./three/Skyline"), { ssr: false });

/** The opening: the valuation landscape rises out of the dark, then the headline numbers arrive. */
export default function Landing({ defaults, active, onOpen }: { defaults: Defaults; active: boolean; onOpen: (view?: string) => void }) {
  const calm = useReducedMotion() ?? false;
  const grid = useApi<Grid>("/api/surface", defaults.assumptions);
  const valuation = useApi<Valuation>("/api/valuation", defaults.assumptions);
  const v = valuation.data;
  const above = v?.upside != null && v.upside >= 0;
  // The data loads while the intro plays; the scene and text wait until the site is revealed.
  if (!active) return <section id="top" aria-hidden="true" className="min-h-svh" />;
  const reveal = (delay: number) => ({
    initial: calm ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay: calm ? 0 : delay, ease: [0.2, 0.7, 0.2, 1] as [number, number, number, number] },
  });

  return (
    <section id="top" className="relative isolate flex min-h-svh flex-col overflow-hidden">
      <div className="absolute inset-x-0 top-0 -z-10 h-[42svh] sm:inset-0 sm:h-auto" aria-hidden={!grid.data}>
        {grid.data && (
          <Fallback>
            <Skyline grid={grid.data} price={defaults.assumptions.bridge.price} still={calm} />
          </Fallback>
        )}
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10 hidden bg-linear-to-r from-(--page) via-(--page)/75 to-transparent sm:block sm:via-(--page)/35" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 bg-linear-to-t from-(--page) to-transparent" />

      <motion.header {...reveal(0.1)} className="flex items-center justify-between px-5 py-5 sm:px-10">
        <span className="flex items-center gap-2 text-sm font-extrabold">
          <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-md bg-(--brand) text-xs font-bold text-white">
            T
          </span>
          TCS valuation
        </span>
        <button type="button" onClick={() => onOpen()} className="chip">
          Open the model
        </button>
      </motion.header>

      <div className="flex flex-1 flex-col justify-end px-5 pt-[36svh] pb-28 sm:px-10 sm:pt-0 sm:pb-24">
        <div className="max-w-3xl">
          <p className="mb-3 text-sm text-(--ink-2)">Tata Consultancy Services · five-year discounted cash flow</p>
          <h1 className="text-5xl leading-[1.02] sm:text-7xl">
            <BlurText text="What is TCS really worth?" delay={90} animateBy="words" direction="top" trigger="load" />
          </h1>

          <motion.div {...reveal(2.1)} className="mt-8 flex flex-wrap items-end gap-x-10 gap-y-5" aria-live="polite">
            <div>
              <p className="text-sm text-(--ink-2)">Our model says</p>
              <p className="num-xl text-(--series-3)">
                {v ? <CountUp to={v.fair_value_per_share} prefix="₹" separator="," duration={1.6} trigger="load" decimals={0} /> : "₹…"}
              </p>
            </div>
            <div>
              <p className="text-sm text-(--ink-2)">The market pays</p>
              <p className="num-xl">{rupees(v?.price ?? defaults.price.price)}</p>
            </div>
            {v?.upside != null && (
              <p
                className="num-md rounded-lg border bg-white px-3 py-2"
                style={{ borderColor: above ? "var(--series-1)" : "var(--series-2)", color: above ? "var(--series-1)" : "var(--series-2)" }}
              >
                <span aria-hidden="true">{above ? "▲ " : "▼ "}</span>
                {signedPct(v.upside)} {above ? "upside" : "to the model"}
              </p>
            )}
          </motion.div>

          <motion.p {...reveal(2.4)} className="mt-6 max-w-xl text-base leading-relaxed text-(--ink-2)">
            Every bar in the skyline is one fair value from a different discount rate and terminal growth. Green sits above the
            market price, red below. Change any assumption and the whole model moves.
          </motion.p>

          <motion.div {...reveal(2.7)} className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpen()}
              className="group inline-flex items-center gap-2 rounded-xl bg-(--brand) px-6 py-3 text-sm font-bold text-white shadow-lg shadow-(--brand)/30 transition-transform hover:-translate-y-0.5"
            >
              Open the model
              <ArrowRight aria-hidden="true" size={16} className="transition-transform group-hover:translate-x-1" />
            </button>
            <button type="button" onClick={() => onOpen("Methodology")} className="chip px-5 py-3 text-sm">
              How it works
            </button>
            <span className="text-xs text-(--ink-2)">
              {defaults.price.fallback ? "Saved" : "Live"} quote {day(defaults.price.as_of)}
            </span>
          </motion.div>
        </div>
      </div>

      <motion.button
        {...reveal(3)}
        type="button"
        aria-label="Scroll to the model"
        onClick={() => onOpen()}
        className="absolute bottom-14 left-1/2 hidden -translate-x-1/2 text-(--ink-2) sm:block"
      >
        <ChevronDown aria-hidden="true" className="animate-bounce" />
      </motion.button>
    </section>
  );
}
