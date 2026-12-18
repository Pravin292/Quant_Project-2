"use client";

import { Download, FileText, Share2, SlidersHorizontal } from "lucide-react";

import { day, rupees, signedPct } from "@/lib/format";
import type { Defaults, ScenarioName, Valuation } from "@/lib/types";

const SCENARIOS: ScenarioName[] = ["bear", "base", "bull"];

export interface CommandBarProps {
  defaults: Defaults;
  valuation: Valuation | null;
  scenario: ScenarioName;
  onScenario: (s: ScenarioName) => void;
  status: string;
  canExport: boolean;
  exporting: boolean;
  onAssumptions: () => void;
  onExcel: () => void;
  onReport: () => void;
  onShare?: () => void;
  shareLabel: string | null;
}

function Action({ icon, label, onClick, disabled, primary }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`chip inline-flex items-center gap-2 disabled:opacity-50 ${primary ? "chip-solid" : ""}`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
      <span className="sr-only sm:hidden">{label}</span>
    </button>
  );
}

/** The sticky top bar: what is being valued, which case, the headline readout, and the actions. */
export default function CommandBar(p: CommandBarProps) {
  const v = p.valuation;
  const above = v?.upside != null && v.upside >= 0;
  return (
    <div className="sticky top-0 z-30 border-b border-(--line) bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-extrabold">{p.defaults.company.name}</h2>
          <p className="text-xs text-(--ink-2)">
            {p.defaults.company.ticker} · statements {day(p.defaults.company.fetched_at)}
          </p>
        </div>

        <div role="radiogroup" aria-label="Scenario" className="flex rounded-lg border border-(--line) bg-(--surface) p-0.5">
          {SCENARIOS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={p.scenario === s}
              onClick={() => p.onScenario(s)}
              className={`rounded-md px-3 py-1 text-sm capitalize transition-colors ${p.scenario === s ? "bg-(--brand) font-semibold text-white" : "text-(--ink-2) hover:text-(--ink)"}`}
            >
              {s}
            </button>
          ))}
        </div>

        <div aria-live="polite" className="flex items-baseline gap-4 text-sm">
          <span>
            <span className="text-(--ink-2)">Model </span>
            <strong data-testid="fair-value" className="num-md text-(--series-3)">
              {rupees(v?.fair_value_per_share)}
            </strong>
          </span>
          <span>
            <span className="text-(--ink-2)">Market </span>
            <strong className="num-md">{rupees(v?.price)}</strong>
          </span>
          {v?.upside != null && (
            <strong className="num-md" style={{ color: above ? "var(--series-1)" : "var(--series-2)" }}>
              <span aria-hidden="true">{above ? "▲ " : "▼ "}</span>
              {signedPct(v.upside)}
            </strong>
          )}
          <span className="text-xs text-(--ink-2)">{p.status}</span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Action icon={<SlidersHorizontal size={15} aria-hidden="true" />} label="Assumptions" onClick={p.onAssumptions} primary />
          <Action icon={<Download size={15} aria-hidden="true" />} label={p.exporting ? "Preparing…" : "Excel"} onClick={p.onExcel} disabled={!p.canExport} />
          <Action icon={<FileText size={15} aria-hidden="true" />} label="Report" onClick={p.onReport} disabled={!p.canExport} />
          {p.onShare && <Action icon={<Share2 size={15} aria-hidden="true" />} label={p.shareLabel ?? "Share"} onClick={p.onShare} />}
        </div>
      </div>
    </div>
  );
}
