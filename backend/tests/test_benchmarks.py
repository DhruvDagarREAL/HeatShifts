import csv
import json

from backend.app.metrics import evaluate
from backend.app.schemas import Scenario
from experiments.run_benchmarks import OUT, perturbations
from experiments.summarize import summarize


def read(name):
    return json.loads((OUT / (name + ".json")).read_text(encoding="utf8"))


def test_archived_results():
    rows = read("benchmark")
    inputs = read("inputs")
    with (OUT / "benchmark.csv").open(encoding="utf8") as f:
        csv_rows = list(csv.DictReader(f))
    assert len(rows) == len(csv_rows) == 192
    assert len({(r["scenario_id"], r["method"]) for r in rows}) == 192
    for r, c in zip(rows, csv_rows):
        assert (r["scenario_id"], r["method"], r["status"]) == (
            c["scenario_id"],
            c["method"],
            c["status"],
        )
        d = Scenario.model_validate(inputs[r["scenario_id"]])
        if not r["verified"]:
            assert r["rooms"] is None and r["total_proxy"] is None
            continue
        p = evaluate(d, r["rooms"])
        assert p["status"] == "VALID"
        assert (p["group"], p["total"], p["worst"], p["mean"], p["moves"]) == (
            r["group"],
            r["total_proxy"],
            r["worst_group_proxy"],
            r["student_weighted_mean"],
            r["moves"],
        )
        peaks = [p["worst"]]
        for key, x in perturbations(d):
            check = evaluate(x, r["rooms"])
            assert [check["total"], check["worst"]] == r["sensitivity"][key]
            if x.reference_c == 26:
                peaks.append(check["worst"])
        assert max(peaks) == r["max_worst_at_26c"]
        if r["scenario_id"] == "zero":
            assert r["total_proxy_pct"] is None


def test_summary():
    rows = read("benchmark")
    s = summarize(rows)
    assert s == read("summary")
    assert s["n"] == 60 and not s["excluded"]
    assert s["controls"]["closure"] == ["BLOCKED_POLICY"] * 3
    assert s["controls"]["missing"] == ["MISSING_DATA"] * 3
    assert s["controls"]["capacity"] == ["INVALID_INPUT", "INFEASIBLE", "INFEASIBLE"]
    for p in s["points"]:
        assert p["gain"] >= 0 and p["extra"] >= 0
