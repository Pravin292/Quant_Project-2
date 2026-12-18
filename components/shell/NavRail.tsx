"use client";

import { BookOpen, Dices, Grid3x3, History, Layers, LayoutDashboard, TrendingUp, Users, type LucideIcon } from "lucide-react";

export const VIEWS = [
  { name: "Overview", short: "Overview", icon: LayoutDashboard },
  { name: "Historical", short: "History", icon: History },
  { name: "Forecast", short: "Forecast", icon: TrendingUp },
  { name: "Valuation bridge", short: "Bridge", icon: Layers },
  { name: "Sensitivity", short: "Sensitivity", icon: Grid3x3 },
  { name: "Monte Carlo", short: "Monte Carlo", icon: Dices },
  { name: "Peers", short: "Peers", icon: Users },
  { name: "Methodology", short: "Method", icon: BookOpen },
] as const satisfies readonly { name: string; short: string; icon: LucideIcon }[];

export type View = (typeof VIEWS)[number]["name"];

/** Vertical icon rail on desktop; a scrolling strip on phones. */
export default function NavRail({ view, onView }: { view: View; onView: (v: View) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Views"
      aria-orientation="vertical"
      className="flex gap-1 overflow-x-auto py-3 lg:sticky lg:top-20 lg:flex-col lg:self-start lg:overflow-visible lg:py-5"
    >
      {VIEWS.map(({ name, short, icon: Icon }) => {
        const on = view === name;
        return (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={name}
            onClick={() => onView(name)}
            className={`relative flex min-w-[4.5rem] shrink-0 flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[11px] transition-colors lg:min-w-0 ${
              on ? "bg-(--brand-soft) font-semibold text-(--ink)" : "text-(--ink-2) hover:bg-(--raised) hover:text-(--ink)"
            }`}
          >
            {on && <span aria-hidden="true" className="absolute inset-y-2 left-0 hidden w-0.5 rounded-full bg-(--brand) lg:block" />}
            <Icon size={19} aria-hidden="true" style={{ color: on ? "var(--brand)" : undefined }} />
            <span aria-hidden="true">{short}</span>
          </button>
        );
      })}
    </div>
  );
}
