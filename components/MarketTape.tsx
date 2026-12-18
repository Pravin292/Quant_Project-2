"use client";

import { useApi } from "@/lib/api";
import { num, rupees } from "@/lib/format";
import type { Multiples, Peers } from "@/lib/types";
import LogoLoop, { type LogoItem } from "./reactbits/LogoLoop";

const times = (v: number | null) => (v === null ? "n/a" : `${num(v, 1)}x`);

function Quote({ m, selected }: { m: Multiples; selected: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-2 text-sm whitespace-nowrap">
      <strong className={selected ? "text-(--series-3)" : ""}>{m.ticker.replace(".NS", "")}</strong>
      <span>{rupees(m.price)}</span>
      <span className="text-(--ink-2)">P/E {times(m.pe)}</span>
      <span className="text-(--ink-2)">EV/EBITDA {times(m.ev_ebitda)}</span>
    </span>
  );
}

/** A ticker tape of the selected company and its peers, from the same data as the Peers tab. */
export default function MarketTape({ ticker }: { ticker: string }) {
  const query = useApi<Peers>(`/api/peers?ticker=${encodeURIComponent(ticker)}`);
  const data = query.data;
  if (!data) return <div aria-hidden="true" className="h-11 border-y border-(--line)" />;
  const logos: LogoItem[] = [data.subject, ...data.peers].map((m) => ({
    node: <Quote m={m} selected={m.ticker === ticker} />,
    ariaLabel: `${m.name}: price ${rupees(m.price)}, P/E ${times(m.pe)}, EV/EBITDA ${times(m.ev_ebitda)}`,
  }));
  return (
    <div className="border-y border-(--line) bg-(--surface) py-2.5" role="region" aria-label="Peer quotes">
      <LogoLoop logos={logos} speed={40} gap={56} logoHeight={22} fadeOut fadeOutColor="var(--surface-solid)" pauseOnHover ariaLabel="Peer quotes" />
    </div>
  );
}
