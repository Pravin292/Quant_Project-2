# Changelog

## Unreleased

- Frontend redesigned: bright finance palette (indigo, gold for the model, green and red for market direction), one typeface, and a fixed numeric type scale.
- New 3D opening: a candlestick chart builds itself while the data loads, then an iris reveals the site and the valuation landscape rises as a 3D skyline.
- New shell: command bar, icon rail, assumptions drawer; Overview with headline figures and a 3D range tower. React Bits components added under `components/reactbits/`.
- Fixed: console errors from a drei `Html` overlay, API rate-limit hits from duplicate requests (identical requests are now shared for 20 s), and the Next.js root warning (`turbopack.root`).
- Tests: e2e covers the intro, skip, scenario switch, assumptions drawer and loading another company.

## 1.0.0 (28 November 2026)

### Added
- Valuation engine: loader, historical ratios, forecast, WACC and regression beta, terminal value,
  bridge, warnings, reverse DCF, sensitivity, tornado, scenarios, Monte Carlo, peers.
- Excel export with live formulas and a two-page PDF report.
- FastAPI endpoints with validation, caching, rate limit and structured logs.
- Next.js dashboard: eight tabs, 3D views, football field, editable probabilities, share link,
  Screener.in upload.
- Daily data refresh, CI, live-site smoke test, case study, architecture diagram.

### Fixed
- Vercel build: dependencies declared in `pyproject.toml`, Python 3.12.
- Data refresh on cloud runners when Yahoo omits the market value.

### Not included
- AI annual-report explainer (M17, optional).

## Unreleased

### Changed
- Model constants (scenarios, Monte Carlo, beta, debt and tax fallbacks, 3D grid) moved into `config.yaml`.
- Defaults now report every fallback or limit they applied (`notes` in `/api/defaults`, shown in the dashboard).
- The data refresh tracks every company that has a snapshot; the workflow can add a ticker.
