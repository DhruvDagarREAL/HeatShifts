"""Generate synthetic inputs and measure the real engine. Run from the project root."""

import csv
import json
import platform
from pathlib import Path
from random import Random
from time import perf_counter

import ortools

from backend.app.metrics import evaluate
from backend.app.schemas import Scenario
from backend.app.solver import optimize

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend/results"
METHODS = ("baseline", "efficiency-first", "equity-aware")


def cedar():
    return Scenario.model_validate_json(
        (ROOT / "backend/fixtures/cedar.json").read_bytes()
    )


def cases():
    for seed in range(30):
        d = cedar()
        rng = Random(seed)
        for g, r in zip(d.groups, d.rooms):
            g.student_count = rng.randint(20, min(32, r.capacity))
            if seed % 2:
                r.capacity = g.student_count
        d.groups[0].accessibility_requirement = bool(seed % 2)
        d.policy.max_moves = (2, 4, 6)[seed // 6 % 3]
        profile = ("mixed",) * 4 + ("uniform", "near")
        kind = profile[seed % 6]
        for o in d.indoor_temperature:
            if kind == "mixed":
                o.value_c = round(o.value_c + rng.randint(-15, 15) / 10, 2)
            elif kind == "uniform":
                o.value_c = 28
            else:
                o.value_c = 28 + rng.randint(-2, 2) / 100
        for library in ("open", "outage"):
            x = d.model_copy(deep=True)
            if library == "outage":
                next(
                    r for r in x.rooms if r.room_id == "Library"
                ).available_periods = []
            yield f"day-{seed:02}-{library}", seed, kind, library, x
    for name in ("closure", "missing", "capacity", "zero"):
        d = cedar()
        if name == "closure":
            d.policy.closure = True
        elif name == "missing":
            d.indoor_temperature.pop(0)
        elif name == "capacity":
            d.rooms[0].capacity = 1
        else:
            for o in d.indoor_temperature:
                o.value_c = 24
        yield name, None, "control", "open", d


def perturbations(d):
    for ref in (25, 27):
        x = d.model_copy(deep=True)
        x.reference_c = ref
        yield f"Reference {ref} °C", x
    for sign in (1, -1):
        x = d.model_copy(deep=True)
        offsets = {r.room_id: sign * 0.5 * (-1) ** i for i, r in enumerate(x.rooms)}
        for o in x.indoor_temperature:
            o.value_c = round(o.value_c + offsets[o.room_id], 2)
        yield ("Odd rooms warmer" if sign == 1 else "Even rooms warmer"), x


def measure(d, method):
    start = perf_counter()
    out = evaluate(d) if method == "baseline" else optimize(d, method)
    elapsed = round(1000 * (perf_counter() - start), 3)
    plan = out if method == "baseline" else out.get("plan", {})
    checked = None
    if "rooms" in plan:
        checked = evaluate(d, plan["rooms"])
        if checked != plan or checked["status"] != "VALID":
            raise RuntimeError("Verification failed")
    errors = out.get("violations", [])
    capacity = sum("insufficient capacity" in e for e in errors)
    overlaps = sum("double booking" in e for e in errors)
    observed = checked is not None or bool(errors)
    sensitivity = {}
    if checked:
        for key, x in perturbations(d):
            p = evaluate(x, plan["rooms"])
            sensitivity[key] = [p["total"], p["worst"]]
    return {
        "method": method,
        "total_proxy": plan.get("total"),
        "worst_group_proxy": plan.get("worst"),
        "student_weighted_mean": plan.get("mean"),
        "moves": plan.get("moves"),
        "runtime_ms": elapsed,
        "status": out["status"],
        "capacity_violations": capacity if observed else None,
        "overlap_violations": overlaps if observed else None,
        "policy_violations": len(errors) - capacity - overlaps if observed else None,
        "verified": checked is not None,
        "group": plan.get("group"),
        "rooms": plan.get("rooms"),
        "sensitivity": sensitivity,
        "max_worst_at_26c": max(
            plan["worst"],
            sensitivity["Odd rooms warmer"][1],
            sensitivity["Even rooms warmer"][1],
        )
        if checked
        else None,
        "detail": errors or out.get("reason") or out.get("missing_or_stale"),
        "proven": out.get("proven"),
    }


def run():
    rows = []
    inputs = {}
    for name, seed, kind, library, d in cases():
        d.scenario_id = name
        d.name = "Synthetic benchmark / " + name
        d.assumptions = ["First period fixed", f"Library {library}", kind]
        for o in d.indoor_temperature:
            o.scenario_id = name
        d = Scenario.model_validate(d.model_dump())
        inputs[name] = d.model_dump()
        for method in METHODS:
            row = dict(
                scenario_id=name,
                seed=seed,
                profile=kind,
                library=library,
                data_mode="synthetic",
                **measure(d, method),
            )
            if method == "baseline":
                base = row
            for metric in ("total_proxy", "worst_group_proxy"):
                delta = (
                    round(base[metric] - row[metric], 8)
                    if base["verified"] and row["verified"]
                    else None
                )
                row[metric + "_reduction"] = delta
                row[metric + "_pct"] = (
                    100 * delta / base[metric]
                    if delta is not None and base[metric]
                    else None
                )
            rows.append(row)
        print(name, rows[-1]["status"], flush=True)
    OUT.mkdir(exist_ok=True)
    for key, obj in [
        ("inputs", inputs),
        ("benchmark", rows),
        (
            "versions",
            {"python": platform.python_version(), "ortools": ortools.__version__},
        ),
    ]:
        (OUT / (key + ".json")).write_text(
            json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf8"
        )
    with (OUT / "benchmark.csv").open("w", encoding="utf8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0])
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {
                    k: json.dumps(v, ensure_ascii=False)
                    if isinstance(v, (list, dict))
                    else v
                    for k, v in row.items()
                }
            )


if __name__ == "__main__":
    run()
