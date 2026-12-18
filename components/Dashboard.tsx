"use client";

import { useCallback, useEffect, useState } from "react";

import { download, upload, useApi, useDebounced } from "@/lib/api";
import { rupees } from "@/lib/format";
import { decodeShare, encodeShare, matchesDefaults, type Shared } from "@/lib/share";
import type { Assumptions, Defaults, Probabilities, ScenarioName, Scenarios, Uploaded, Valuation } from "@/lib/types";
import { AnimatePresence, motion } from "motion/react";

import BridgeTab from "./BridgeTab";
import ForecastTab from "./ForecastTab";
import HistoricalTab from "./HistoricalTab";
import InputsPanel from "./InputsPanel";
import Landing from "./Landing";
import Splash from "./Splash";
import MarketTape from "./MarketTape";
import MethodologyTab from "./MethodologyTab";
import MonteCarloTab from "./MonteCarloTab";
import PeersTab from "./PeersTab";
import SensitivityTab from "./SensitivityTab";
import SummaryTab from "./SummaryTab";
import CommandBar from "./shell/CommandBar";
import Drawer from "./shell/Drawer";
import NavRail, { VIEWS, type View } from "./shell/NavRail";
import { Notice, Skeleton } from "./ui";

const DEFAULT_TICKER = "TCS.NS";
const DEFAULT_PROBABILITIES: Probabilities = { bear: 0.25, base: 0.5, bull: 0.25 };
const readHash = () =>
  typeof window === "undefined" ? null : decodeShare(window.location.hash.replace(/^#s=/, ""));

export default function Dashboard() {
  // The link is read after mounting so the server and first client render match.
  const [start, setStart] = useState<{ ticker: string; link: ReturnType<typeof readHash>; broken: boolean } | null>(null);
  useEffect(() => {
    const load = () => {
      const link = readHash();
      setStart({
        ticker: link?.a.ticker ?? DEFAULT_TICKER,
        link,
        broken: window.location.hash.startsWith("#s=") && link === null,
      });
    };
    const timer = setTimeout(load, 0);
    window.addEventListener("hashchange", load); // a pasted link in the same tab
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", load);
    };
  }, []);

  const [uploaded, setUploaded] = useState<Uploaded | null>(null);
  const defaults = useApi<Defaults>(
    start ? `/api/defaults?ticker=${encodeURIComponent(start.ticker)}` : null,
  );
  const fetched = defaults.data && defaults.data.company.ticker === start?.ticker ? defaults.data : null;
  const ready: Defaults | null = uploaded ?? fetched;

  const [wanted, setWanted] = useState<View | null>(null);

  // The intro plays once per visit, and never for a shared link or for people who prefer less motion.
  const [phase, setPhase] = useState<"splash" | "exiting" | "open">("splash");
  const [still, setStill] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let seen = false;
      try {
        seen = sessionStorage.getItem("tcs-intro") === "1";
      } catch {
        /* storage blocked: show the intro */
      }
      setStill(reduce);
      if (reduce || seen || window.location.hash.startsWith("#s=")) setPhase("open");
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (phase === "open") return;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [phase]);
  const leaving = useCallback(() => setPhase("exiting"), []);
  const done = useCallback(() => {
    setPhase("open");
    try {
      sessionStorage.setItem("tcs-intro", "1");
    } catch {
      /* ignore */
    }
  }, []);

  const open = useCallback((view?: string) => {
    if (view) setWanted(VIEWS.find((v) => v.name === view)?.name ?? null);
    document.getElementById("model")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  // Someone opening a shared link wants the model, not the introduction.
  useEffect(() => {
    if (start?.link || start?.broken) document.getElementById("model")?.scrollIntoView();
  }, [start]);

  return (
    <div>
      {phase !== "open" && <Splash ready={!!ready || !!defaults.error} still={still} onLeaving={leaving} onDone={done} />}
      {ready && !uploaded && !start?.link && !start?.broken && <Landing defaults={ready} active={phase !== "splash"} onOpen={open} />}
      <div id="model" className="scroll-mt-0 pb-12">
        {defaults.error ? (
          <div className="mx-auto max-w-3xl p-6">
            <Notice kind="error">{defaults.error} Reload the page to try again.</Notice>
          </div>
        ) : ready && start ? (
          <Model
            key={`${ready.company.ticker} ${ready.company.fetched_at} ${start.link ? encodeShare({ assumptions: start.link.a, scenario: start.link.s }) : ""}`}
            defaults={ready}
            uploaded={uploaded}
            link={uploaded ? null : start.link}
            broken={start.broken && !uploaded}
            wanted={wanted}
            onUpload={async (file) => {
              const data = await upload<Uploaded>("/api/upload", file);
              window.history.replaceState(null, "", window.location.pathname);
              setUploaded(data);
            }}
            onTicker={(ticker) => {
              setUploaded(null);
              window.history.replaceState(null, "", window.location.pathname);
              setStart({ ticker, link: null, broken: false });
            }}
          />
        ) : (
          <div className="mx-auto max-w-[1600px] p-6">
            <Skeleton rows={5} />
          </div>
        )}
      </div>
      <footer className="fixed inset-x-0 bottom-0 z-20 flex h-10 items-center gap-4 border-t border-(--line) bg-(--surface) pl-4">
        <span className="shrink-0 text-xs text-(--ink-2)">Educational model. Not investment advice.</span>
        <div className="hidden min-w-0 flex-1 sm:block">{ready && !uploaded && <MarketTape ticker={ready.company.ticker} />}</div>
      </footer>
    </div>
  );
}

function Model({
  defaults,
  link,
  broken,
  onTicker,
  uploaded,
  onUpload,
  wanted,
}: {
  wanted: View | null;
  defaults: Defaults;
  link: ReturnType<typeof readHash>;
  broken: boolean;
  onTicker: (ticker: string) => void;
  uploaded: Uploaded | null;
  onUpload: (file: File) => Promise<void>;
}) {
  const usable = link !== null && matchesDefaults(link.a, defaults.assumptions);
  const initial: Shared = usable
    ? {
        scenario: link.s,
        assumptions: { ...link.a, wacc: { ...link.a.wacc, sources: defaults.assumptions.wacc.sources } },
      }
    : { scenario: "base", assumptions: defaults.assumptions };

  const [assumptions, setAssumptions] = useState<Assumptions>(initial.assumptions);
  const [scenario, setScenario] = useState<ScenarioName>(initial.scenario);
  const [tab, setTab] = useState<View>("Overview");
  const [lastWanted, setLastWanted] = useState(wanted);
  if (wanted !== lastWanted) {
    setLastWanted(wanted);
    if (wanted) setTab(wanted);
  }
  const [probabilities, setProbabilities] = useState((usable && link.p) || DEFAULT_PROBABILITIES);
  const [drawer, setDrawer] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const base = useDebounced(assumptions);
  const scenarios = useApi<Scenarios>("/api/scenarios", { assumptions: base, probabilities });
  const scenarioInputs = scenarios.loading ? null : (scenarios.data?.scenarios[scenario].assumptions ?? null);
  const active = scenario === "base" ? base : scenarioInputs;
  const [lastActive, setLastActive] = useState<Assumptions>(base);
  if (active && active !== lastActive && JSON.stringify(active) !== JSON.stringify(lastActive)) {
    setLastActive(active);
  }
  const valuation = useApi<Valuation>("/api/valuation", lastActive);

  const weighted = JSON.stringify(probabilities) === JSON.stringify(DEFAULT_PROBABILITIES) ? undefined : probabilities;
  const changed = weighted !== undefined || scenario !== "base" || JSON.stringify(assumptions) !== JSON.stringify(defaults.assumptions);
  const hash = changed && !uploaded ? `#s=${encodeShare({ assumptions: base, scenario, probabilities: weighted })}` : "";
  useEffect(() => {
    window.history.replaceState(null, "", `${window.location.pathname}${hash}`);
  }, [hash]);

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#s=${encodeShare({ assumptions, scenario, probabilities: weighted })}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Link copied");
    } catch {
      setCopied("Copy the address bar to share");
    }
    setTimeout(() => setCopied(null), 3000);
  };

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const save = async (path: string, body: unknown, name: string) => {
    setExporting(true);
    setExportError(null);
    try {
      await download(path, body, name);
    } catch (e) {
      setExportError((e as Error).message);
    }
    setExporting(false);
  };

  const error = valuation.error ?? scenarios.error;
  const v = valuation.data;
  const busy = valuation.loading || scenarios.loading;

  return (
    <>
      <CommandBar
        defaults={defaults}
        valuation={v ?? null}
        scenario={scenario}
        onScenario={setScenario}
        status={busy ? "updating…" : error ? "not updated" : ""}
        canExport={!exporting && !busy && !error}
        exporting={exporting}
        onAssumptions={() => setDrawer(true)}
        onExcel={() => save("/api/export", { assumptions: lastActive }, "dcf_model.xlsx")}
        onReport={() => save("/api/report", { assumptions: lastActive, probabilities }, "dcf_report.pdf")}
        onShare={uploaded ? undefined : share}
        shareLabel={copied}
      />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Assumptions">
        {scenario !== "base" && (
          <p className="mb-4 rounded-lg border border-(--line) bg-(--raised) p-3 text-xs text-(--ink-2)">
            The sliders show the base case. The {scenario} case shifts growth, margin and terminal growth from it.
          </p>
        )}
        <InputsPanel
          defaults={defaults}
          assumptions={assumptions}
          onChange={setAssumptions}
          onTicker={onTicker}
          onUpload={onUpload}
          onReset={() => {
            setAssumptions(defaults.assumptions);
            setScenario("base");
            setProbabilities(DEFAULT_PROBABILITIES);
          }}
        />
      </Drawer>

      <div className="mx-auto max-w-[1600px] px-4 lg:grid lg:grid-cols-[76px_minmax(0,1fr)] lg:gap-6">
        <NavRail
          view={tab}
          onView={(next) => {
            setTab(next);
            document.getElementById("model")?.scrollIntoView();
          }}
        />
        <main className="min-w-0 space-y-4 pb-10 lg:pt-5">
          {(broken || (link !== null && !usable)) && (
            <Notice kind="warn">That shared link could not be read, so the defaults are shown.</Notice>
          )}
          {usable && changed && (
            <p className="text-xs text-(--ink-2)">
              Custom assumptions are in this page&apos;s link, including the share price of {rupees(assumptions.bridge.price)}.
            </p>
          )}
          {error && <Notice kind="error">{error}</Notice>}
          {exportError && <Notice kind="error">{exportError}</Notice>}
          {defaults.notes.length > 0 && (
            <Notice kind="warn">
              Some defaults were filled in or limited:
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {defaults.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </Notice>
          )}
          {uploaded && (
            <Notice kind="warn">
              Uploaded data: {uploaded.company.quality_warnings.join(" ")} Beta starts at 1, and scenario and Monte Carlo
              ranges are borrowed from {"TCS"}.
            </Notice>
          )}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              role="tabpanel"
              aria-label={tab}
              className={error ? "opacity-50" : ""}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {tab === "Historical" ? (
                <HistoricalTab company={defaults.company} uploaded={uploaded?.historical ?? null} />
              ) : !v ? (
                error ? null : <Skeleton />
              ) : tab === "Overview" ? (
                <SummaryTab
                  defaults={defaults}
                  assumptions={lastActive}
                  valuation={v}
                  scenario={scenario}
                  scenarios={scenarios.data}
                  probabilities={probabilities}
                  onProbabilities={setProbabilities}
                  week52={defaults.week_52}
                  ticker={uploaded ? null : defaults.company.ticker}
                />
              ) : tab === "Forecast" ? (
                <ForecastTab assumptions={assumptions} valuation={v} onChange={setAssumptions} />
              ) : tab === "Valuation bridge" ? (
                <BridgeTab defaults={defaults} valuation={v} shares={lastActive.bridge.diluted_shares} />
              ) : tab === "Methodology" ? (
                <MethodologyTab defaults={defaults} />
              ) : tab === "Monte Carlo" ? (
                <MonteCarloTab assumptions={lastActive} />
              ) : tab === "Peers" ? (
                uploaded ? (
                  <Notice kind="warn">The peer table compares listed companies; choose a ticker to see it.</Notice>
                ) : (
                  <PeersTab ticker={defaults.company.ticker} fairValue={v.fair_value_per_share} price={v.price} />
                )
              ) : (
                <SensitivityTab assumptions={lastActive} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </>
  );
}
