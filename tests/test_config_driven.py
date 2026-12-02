"""Model constants come from config.yaml; fallback defaults are reported; the universe is data driven."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest
from api import index, middleware, service
from fastapi.testclient import TestClient

from dcf import defaults, loader, montecarlo, scenarios, wacc
from dcf.config import load_config

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOTS = ROOT / "data/snapshots"


def tcs() -> dict[str, Any]:
    return loader.load_snapshot("TCS.NS", SNAPSHOTS)


def test_modelling_constants_are_the_config_values() -> None:
    cfg = load_config()
    assert scenarios.DEFAULT_PROBABILITIES == cfg["scenarios"]["probabilities"]
    assert [scenarios.GROWTH_FLOOR, scenarios.GROWTH_CAP] == cfg["scenarios"]["growth_swing"]
    assert [scenarios.MARGIN_FLOOR, scenarios.MARGIN_CAP] == cfg["scenarios"]["margin_swing"]
    assert wacc.Z_95 == cfg["wacc"]["z_95"]
    assert wacc.BLUME_WEIGHT == pytest.approx(2 / 3)
    s = montecarlo.McSettings()
    mc = cfg["monte_carlo"]
    assert (s.runs, s.seed, s.bins, s.wacc_sd) == (
        mc["runs"],
        mc["seed"],
        mc["bins"],
        mc["wacc_sd"],
    )
    assert s.terminal_growth_swing == mc["terminal_growth_swing"]
    assert sum(cfg["scenarios"]["probabilities"].values()) == pytest.approx(1.0)


def test_monte_carlo_wacc_spread_uses_the_config_floor() -> None:
    floor = load_config()["monte_carlo"]["wacc_sd_floor"]
    tiny = montecarlo.settings_from_context(0.01, 0.01, 1e-9, 0.07)
    assert tiny.wacc_sd == floor
    unknown = montecarlo.settings_from_context(0.01, 0.01, None, 0.07)
    assert unknown.wacc_sd == load_config()["monte_carlo"]["wacc_sd"]


def test_a_normal_company_needs_no_fallbacks() -> None:
    bundle = defaults.build_defaults(tcs(), peers_dir=SNAPSHOTS)
    assert bundle.notes == []


def test_missing_tax_data_is_reported_not_silent() -> None:
    snap = copy.deepcopy(tcs())
    snap["income"]["tax_provision"] = {fy: None for fy in snap["fiscal_years"]}
    _, _, notes = wacc.default_wacc_inputs_with_notes(snap)
    assert any("Tax rate" in n and "25%" in n for n in notes)


def test_a_capped_cost_of_debt_is_reported() -> None:
    snap = copy.deepcopy(tcs())
    last = snap["fiscal_years"][-1]
    snap["income"]["interest_expense"][last] = 10 * (snap["balance"]["total_debt"][last] or 1)
    inputs, _, notes = wacc.default_wacc_inputs_with_notes(snap)
    assert inputs.cost_of_debt == wacc.COST_OF_DEBT_CAP
    assert any("Cost of debt" in n and "limited" in n for n in notes)


def test_limited_defaults_are_reported() -> None:
    snap = copy.deepcopy(tcs())
    for fy in snap["fiscal_years"]:  # absurd growth history
        snap["income"]["revenue"][fy] = snap["income"]["revenue"][snap["fiscal_years"][0]] * (
            3 ** snap["fiscal_years"].index(fy)
        )
    bundle = defaults.build_defaults(snap, peers_dir=SNAPSHOTS)
    assert any("Revenue growth" in n and "limited" in n for n in bundle.notes)


def test_api_returns_the_notes() -> None:
    middleware.reset_rate_limit()
    service._PRICE_CACHE.clear()
    index._CACHE.clear()
    body = TestClient(index.app).get("/api/defaults").json()
    assert body["notes"] == []
    assert isinstance(body["notes"], list)


def test_universe_is_config_plus_existing_snapshots_plus_requests(tmp_path: Path) -> None:
    cfg = {"company": {"ticker": "A.NS"}, "peers": ["B.NS", "C.NS"]}
    (tmp_path / "ZZZ.NS_2026-01-01.json").write_text(json.dumps({}))
    (tmp_path / "A.NS_2026-01-01.json").write_text(json.dumps({}))
    assert loader.snapshot_universe(cfg, tmp_path) == ["A.NS", "B.NS", "C.NS", "ZZZ.NS"]
    assert loader.snapshot_universe(cfg, tmp_path, [" reliance.ns", "b.ns"]) == [
        "A.NS",
        "B.NS",
        "C.NS",
        "ZZZ.NS",
        "RELIANCE.NS",
    ]
    for bad in ("x; rm -rf /", "$(id)", "", "a" * 30):
        with pytest.raises(ValueError):
            loader.snapshot_universe(cfg, tmp_path, [bad])


def test_unknown_ticker_message_explains_how_to_add_one() -> None:
    with pytest.raises(Exception, match="Refresh data snapshot"):
        service.snapshot("NOPE.NS")
