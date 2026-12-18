"use client";

import { useId, useState, type ReactNode } from "react";

import SpotlightCard from "./reactbits/SpotlightCard";

export function Card({ title, children, note }: { title?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="panel rise min-w-0 p-5">
      {title && (
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden="true" className="h-4 w-1 rounded-full bg-(--brand)" />
          {title}
        </h2>
      )}
      {children}
      {note && <p className="mt-3 text-xs leading-relaxed text-(--ink-2)">{note}</p>}
    </section>
  );
}

/** Source and date of a number: shown on hover, keyboard focus or tap. */
export function Source({ text }: { text: string | undefined }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!text) return null;
  return (
    <span
      className="relative inline-block align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="Show source"
        aria-describedby={open ? id : undefined}
        className="-my-1 ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full border border-(--line) text-[10px] text-(--ink-2)"
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        i
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="fixed inset-x-4 bottom-12 z-30 rounded border border-(--line) bg-(--surface) p-2 text-left text-xs font-normal text-(--ink) shadow-lg sm:absolute sm:inset-x-auto sm:bottom-6 sm:left-0 sm:w-64"
        >
          {text}
        </span>
      )}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  source,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  source?: string;
  tone?: "gold" | "gain" | "loss";
}) {
  const colour = tone === "gold" ? "var(--series-3)" : tone === "gain" ? "var(--series-1)" : tone === "loss" ? "var(--series-2)" : undefined;
  return (
    <SpotlightCard
      theme="light"
      spotlightColor="#5b3df5"
      className="rise min-w-0"
      style={{ padding: "1.1rem 1.25rem", borderRadius: "1rem", ["--spotlight-card-surface" as string]: "var(--surface-solid)" }}
    >
      <div className="text-xs text-(--ink-2)">
        {label}
        <Source text={source} />
      </div>
      <div className="num-lg mt-2" style={{ color: colour }}>
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-(--ink-2)">{sub}</div>}
    </SpotlightCard>
  );
}

export function Notice({ kind, children }: { kind: "warn" | "error"; children: ReactNode }) {
  const colours =
    kind === "warn" ? "border-(--warn-line) bg-(--warn-bg)" : "border-(--error-line) bg-(--error-bg)";
  return (
    <div role={kind === "error" ? "alert" : undefined} className={`rounded-lg border-l-4 p-3 text-sm ${colours}`}>
      <span aria-hidden="true">{kind === "warn" ? "⚠ " : "✕ "}</span>
      {children}
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-label="Loading" aria-busy="true" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-(--raised)" />
      ))}
    </div>
  );
}

export function Table({ head, rows, prose = false }: { head: ReactNode[]; rows: ReactNode[][]; prose?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-(--line) text-xs text-(--ink-2)">
            {head.map((h, i) => (
              <th key={i} scope="col" className={`py-2 pr-3 font-medium ${i && !prose ? "text-right" : "text-left"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-b border-(--line) last:border-0">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-2 pr-3 text-left align-top font-normal">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className={prose ? "py-2 pr-3 text-left align-top" : "py-2 pr-3 text-right whitespace-nowrap"}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
