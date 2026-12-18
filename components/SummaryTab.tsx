"use client";

import dynamic from "next/dynamic";

import { useApi } from "@/lib/api";
import { crore, day, num, pct, rupees, signedPct } from "@/lib/format";
import type { Assumptions, Defaults, Probabilities, ReverseDcf, Scenarios, Valuation } from "@/lib/types";
import CountUp from "./reactbits/CountUp";
import FootballField from "./FootballField";
import ScenarioCard from "./ScenarioCard";
import { Card, Notice, Skeleton, Stat, Table } from "./ui";

const RangeTower = dynamic(() => import("./three/RangeTower"), { ssr: false, loading: () => <Skeleton rows={3} /> });

export default function SummaryTab({
  defaults,
  scenario,
  assumptions,
  valuation: v,
  scenarios,
  probabilities,
  onProbabilities,
  week52,
  ticker,
}: {
  defaults: Defaults;
  scenario: string;
  assumptions: Assumptions;
  valuation: Valuation;
  scenarios: Scenarios | null;
  probabilities: Probabilities;
  onProbabilities: (p: Probabilities) => void;
  week52: Defaults["week_52"];
  ticker: string | null;
}) {
  const reverse = useApi<ReverseDcf>("/api/reverse-dcf", { assumptions });
  const op = assumptions.operating;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Stat
          tone="gold"
          label={`Fair value, ${scenario} case`}
          value={<CountUp to={v.fair_value_per_share} prefix="₹" separator="," duration={0.8} trigger="load" decimals={0} />}
          sub="per share"
          source={`Computed from the assumptions shown. ${defaults.sources.bridge}`}
        />
        <Stat
          label="Market price"
          value={rupees(v.price)}
          sub={`${defaults.price.fallback ? "Saved" : "Live"} quote, ${day(defaults.price.as_of)}`}
          source={`${defaults.price.source}; ${defaults.price.as_of}`}
        />
        <Stat tone={v.upside !== null && v.upside >= 0 ? "gain" : "loss"} label="Model vs market" value={signedPct(v.upside)} sub={v.upside !== null && v.upside >= 0 ? "model above price" : "model below price"} />
        <Stat label="WACC" value={pct(v.wacc_used, 2)} sub={`Cost of equity ${pct(v.wacc.cost_of_equity, 2)}`} />
        <Stat label="Enterprise value" value={`₹${num(v.enterprise_value / 100000, 2)} L cr`} sub={crore(v.enterprise_value)} />
        <Stat label="Terminal value share" value={pct(v.terminal_value_share, 0)} sub="of enterprise value" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card
          title="Model value against the market"
          note={`The column is the 52-week range${week52.week52_low !== null ? ` (${rupees(week52.week52_low)} to ${rupees(week52.week52_high)})` : ""}. The gold disc is the model, the grey disc the market price, and the bar between them is the gap. Drag to rotate.`}
        >
          <RangeTower fair={v.fair_value_per_share} price={v.price} low={week52.week52_low} high={week52.week52_high} />
        </Card>
        <div className="space-y-4">
          <ScenarioCard scenarios={scenarios} probabilities={probabilities} onProbabilities={onProbabilities} />
          <Card title="What is the price assuming? (reverse DCF)">
            <p className="text-sm leading-relaxed">{reverse.error ?? (reverse.loading ? "Solving…" : reverse.data?.message)}</p>
          </Card>
        </div>
      </div>

      {v.warnings.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Check before trusting this result</h2>
          {v.warnings.map((w) => (
            <Notice key={w.code} kind="warn">
              {w.message}
            </Notice>
          ))}
        </div>
      )}

      <FootballField assumptions={assumptions} scenarios={scenarios} week52={week52} ticker={ticker} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Headline assumptions">
          <Table
            head={["Assumption", "Value"]}
            rows={[
              ["Revenue growth, year 1 to 5", `${pct(op.revenue_growth[0])} to ${pct(op.revenue_growth.at(-1))}`],
              ["EBIT margin, year 1", pct(op.ebit_margin[0])],
              ["Tax rate", pct(op.tax_rate)],
              ["WACC", pct(v.wacc_used, 2)],
              ["Cost of equity", pct(v.wacc.cost_of_equity, 2)],
              ["Terminal growth", pct(assumptions.terminal.growth, 2)],
              ["Enterprise value", crore(v.enterprise_value)],
              ["Terminal value share of EV", pct(v.terminal_value_share, 0)],
            ]}
          />
        </Card>
        <div className="space-y-4">
          <ScenarioCard scenarios={scenarios} probabilities={probabilities} onProbabilities={onProbabilities} />
          <Card title="Cross-checks, per share">
            <Table
              head={["Method", "Value"]}
              rows={[
                ["Perpetuity growth (headline)", rupees(v.fair_value_per_share)],
                ["Exit multiple", rupees(v.exit_cross_check?.fair_value_per_share)],
                ["Value driver (growth paid for at ROIC)", rupees(v.value_driver_cross_check?.fair_value_per_share)],
              ]}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
