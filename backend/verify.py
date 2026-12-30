"""Tiny offline oracle. No solver variables or objective expressions are reused."""

from itertools import product
from math import isclose

from .app.main import fixture
from .app.metrics import evaluate
from .app.solver import optimize

MODES = ("efficiency-first", "equity-aware")


def score(plan, mode):
    return ((plan["worst"],) if mode == "equity-aware" else ()) + (
        plan["total"],
        plan["moves"],
    )


def verify(d):
    ids = [r.room_id for r in d.rooms]
    if len(ids) ** len(d.sessions) > 100000:
        raise ValueError("Enumeration is only for tiny examples")
    feasible = []
    for rooms in product(ids, repeat=len(d.sessions)):
        candidate = evaluate(d, list(rooms))
        if candidate["status"] == "VALID":
            feasible.append(candidate)
    results = {}
    for mode in MODES:
        result = optimize(d, mode)
        if not feasible:
            assert result["status"] == "INFEASIBLE"
            continue
        exact = min(score(plan, mode) for plan in feasible)
        assert result["status"] == "OPTIMAL" and result["plan"] in feasible
        assert all(
            isclose(a, b, rel_tol=0, abs_tol=1e-9)
            for a, b in zip(exact, score(result["plan"], mode))
        )
        results[mode] = result["plan"]
    return len(feasible), results


if __name__ == "__main__":
    for name in ("tradeoff", "no-gain", "reserve"):
        count, results = verify(fixture(name))
        print(name, count, "feasible assignments")
        for mode, plan in results.items():
            print(mode, plan)
