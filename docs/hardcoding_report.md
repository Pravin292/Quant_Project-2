# How much of the backend is hardcoded?

**Date:** 2026-12-02 (updated after the changes in section 5) · **Scope:** `api/`, `src/dcf/`, `config.yaml`, `data/snapshots/`, `scripts/refresh_snapshot.py`

## Answer

| Part | Hardcoded | Driven by data or calculation |
|---|---|---|
| Valuation input defaults (~20 numbers) | ~5% (1 of ~20) | ~95% |
| Engine logic and modelling constants | 0 in code; all in `config.yaml` | all configurable, still chosen by hand |
| Which companies can be valued | configured company and peers, plus any added by workflow | Excel upload also works |
| **Backend overall (estimate)** | **~5%** (values chosen by hand, all in one config file) | **~95%** |

These figures are an estimate from reading the code, not a measurement. Counting differently (by lines, or by weighting constants) would move them by a few points. The ranking would not change.

## 1. Data driven, not hardcoded

**Company financials** (`data/snapshots/*.json`)
- Revenue, EBIT, D&A, interest, tax, debt, leases, cash, minority interest, shares, market cap and weekly prices.
- Fetched from yfinance by the daily GitHub Action `refresh-snapshot.yml`, which commits them as dated JSON.
- No financial figure is typed into the code.

**Default assumptions** (`src/dcf/defaults.py`)

| Input | Source |
|---|---|
| Base revenue | latest revenue in snapshot |
| Revenue growth (5 yrs) | historical mean growth, fading to terminal growth |
| EBIT margin | historical mean, held flat |
| Tax, D&A %, CapEx %, NWC % | historical mean / latest effective rate |
| Debt, leases, cash, minority interest, shares | latest balance sheet |
| Exit multiple | median peer EV/EBITDA, or own EV/EBITDA |
| Price | live Yahoo quote (5 min cache), else snapshot price |

**WACC inputs** (`src/dcf/wacc.py:150-217`)

| Input | Source |
|---|---|
| Risk-free rate | FRED `INDIRLTLT01STM` (India 10Y), stored in snapshot `macro` |
| Equity risk premium | Damodaran `ctryprem.xlsx`, stored in snapshot `macro` |
| Beta | regression of weekly returns vs Nifty 50, Blume-adjusted |
| Cost of debt | interest expense / average total debt |
| Debt weight | total debt / (debt + market cap) |
| Tax rate | tax provision / pre-tax income |

Every default goes back to the client with a "source" string, so the dashboard can show where each number came from.

**Uploads:** a Screener.in workbook (`/api/upload`) goes through the same calculations. The only exception is beta, which is assumed to be 1.0 because an upload has no price history.

## 2. What is hardcoded

**2a. The company universe** (`config.yaml`)
- `company.ticker: TCS.NS` and `peers: [INFY.NS, WIPRO.NS, HCLTECH.NS, TECHM.NS]`.
- The API accepts only tickers that have a snapshot file. The only way to value another company is to upload a file.
- This is the most significant hardcoding.

**2b. Modelling constants in code**

| Constant | Value | Location |
|---|---|---|
| Scenario probabilities | bear 25% / base 50% / bull 25% | `src/dcf/scenarios.py:19` |
| Scenario growth/margin shift floor–cap | 1.5% – 5% | `src/dcf/scenarios.py:20-21` |
| Scenario terminal-growth swing | 0.5% | `src/dcf/scenarios.py:22` |
| Monte Carlo growth/margin swing | 1.5% | `src/dcf/montecarlo.py:36-37` |
| Monte Carlo WACC SD (fallback) / TG swing | 1% / 1% | `src/dcf/montecarlo.py:38-39, 145` |
| Blume beta weight | 2/3 | `src/dcf/wacc.py:23` |
| 95% z-value | 1.96 | `src/dcf/wacc.py:22` |
| Cost-of-debt cap | 20% | `src/dcf/wacc.py:183` |
| Tax fallback if data missing | 25% | `src/dcf/wacc.py:191` |
| Exit multiple cap | 100× | `src/dcf/defaults.py` |
| Terminal growth must sit below WACC by | 2 pts | `src/dcf/defaults.py` |
| Surface grid | WACC ±3 pts, growth ±2 pts, 0.25-pt steps | `api/index.py` |

Most of these are standard textbook choices (Blume, 1.96) or safety limits. They are not made-up data. The scenario and Monte Carlo widths are the most subjective. The scenario shifts are partly data-driven: they come from the historical min–max range, clamped between the floor and cap.

**2c. Policy values in `config.yaml`**
- Input bounds: growth −20% to 40%, margin 0–60%, beta 0.2–3.0, terminal growth 0–8%, and so on.
- Warning thresholds: terminal-value share 75%, WACC band 6–18%, and others.
- 5-year forecast horizon, 5% default terminal growth (capped by the risk-free rate and WACC − 2 pts), end-of-year discounting.
- Monte Carlo: 10,000 runs, seed 42.
- API limits: request and upload sizes, 120 requests per minute, cache sizes.

These sit in one config file rather than being scattered through the code, which is good practice.

## 3. Caveat: precomputed is not the same as live

When a request comes in, all financials and macro rates come from the **last committed snapshot**, at most about a day old. The share price is the only live input. The data is not hardcoded, but it is static between refreshes.

## 4. Suggestions to reduce hardcoding (done)

All three suggestions were implemented; see section 5.

## 5. What changed

| Suggestion | Change | Where |
|---|---|---|
| Move constants into config | Scenario probabilities, growth and margin swings, Monte Carlo spreads and bins, the beta weight, the 95% z-value, the cost-of-debt cap, the tax fallback, the exit-multiple cap, the terminal-growth gap and the 3D grid size are now in `config.yaml`. The code reads them; nothing is typed in the modules any more. | `config.yaml`, `scenarios.py`, `montecarlo.py`, `wacc.py`, `defaults.py`, `api/index.py` |
| Warn when a fallback is used | The defaults response now has a `notes` list. It says when a tax rate, cost of debt, beta, terminal growth, exit multiple or any historical average was filled in or limited, and the dashboard shows it under the header. A normal company such as TCS produces no notes. | `wacc.py`, `defaults.py`, `api/service.py`, `Dashboard.tsx` |
| Any company, not five fixed | The daily refresh now tracks the configured company and peers plus every company that already has a snapshot. The "Refresh data snapshot" workflow takes an optional list of tickers to add; they are checked against a strict pattern, passed as data rather than into the shell, and stay refreshed afterwards. | `loader.snapshot_universe`, `refresh_snapshot.py`, `refresh-snapshot.yml` |

**Limits that remain**
- A company must be added once through the workflow; the live API still cannot fetch a ticker the moment someone types it. The serverless runtime has no pandas or yfinance (that kept it small and fast), so an on-demand fetch would need a different design.
- The peer table is still the configured IT-services group, so for a company outside that sector it is not a like-for-like comparison.
- The constants are now easy to change but are still chosen by hand; the scenario and Monte Carlo widths remain the most subjective.
- Data is still static between daily refreshes; only the share price is live.

**Check:** adding Hindustan Unilever as a trial worked end to end (data, defaults, valuation) and produced a note that its cost of debt was limited from 26.2% to 20%. The trial data was not committed.
