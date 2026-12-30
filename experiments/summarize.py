"""Summarize complete paired results, keeping incomplete cases visible."""

import json
from collections import Counter, defaultdict
from statistics import median

from .run_benchmarks import METHODS, OUT


def stats(v):
    return [round(x, 4) for x in (median(v), min(v), max(v))] if v else []


def compare(pairs, metric, setting=None):
    def value(r):
        if setting:
            return r["sensitivity"][setting][int(metric == "worst_group_proxy")]
        return r[metric]

    v = [round(value(a) - value(b), 8) for a, b in pairs]
    return {
        "n": len(v),
        "lower": sum(x > 0 for x in v),
        "same": v.count(0),
        "higher": sum(x < 0 for x in v),
        "reduction": stats(v),
    }


def summarize(rows):
    cases = defaultdict(dict)
    for row in rows:
        cases[row["scenario_id"]][row["method"]] = row
    main = {k: v for k, v in cases.items() if k.startswith("day-")}
    controls = {
        k: [v[m]["status"] for m in METHODS] for k, v in cases.items() if k not in main
    }
    complete = {
        k: [v[m] for m in METHODS]
        for k, v in main.items()
        if all(v[m]["verified"] for m in METHODS)
    }
    status = {m: dict(Counter(v[m]["status"] for v in main.values())) for m in METHODS}
    summary = []
    for i, m in enumerate(METHODS):
        summary.append(
            {
                "method": m,
                "metrics": [
                    stats([v[i][k] for v in complete.values()])
                    for k in (
                        "total_proxy",
                        "worst_group_proxy",
                        "student_weighted_mean",
                        "moves",
                        "runtime_ms",
                    )
                ],
            }
        )
    total = "total_proxy"
    worst = "worst_group_proxy"

    def comparisons(sample, setting=None):
        return [
            {
                "pair": name,
                "total": compare([(v[i], v[j]) for v in sample], total, setting),
                "worst": compare([(v[i], v[j]) for v in sample], worst, setting),
            }
            for i, j, name in [
                (0, 1, "Efficiency vs original"),
                (0, 2, "Equity vs original"),
                (1, 2, "Equity vs efficiency"),
            ]
        ]

    groups = {"All": comparisons(complete.values())}
    for name in ("open", "outage", "mixed", "uniform", "near"):
        groups[name] = comparisons(
            [v for v in complete.values() if name in (v[0]["library"], v[0]["profile"])]
        )
    sensitivity = {s: comparisons(complete.values(), s) for s in rows[0]["sensitivity"]}
    points = [
        {
            "id": k,
            "extra": round(e[total] - f[total], 6),
            "gain": round(f[worst] - e[worst], 6),
            "groups": [r["group"] for r in v],
            "values": [[r[total], r[worst]] for r in v],
        }
        for k, v in complete.items()
        for _, f, e in [v]
    ]
    return {
        "n": len(complete),
        "attempted": len(main),
        "excluded": [k for k in main if k not in complete],
        "controls": controls,
        "status": status,
        "summary": summary,
        "groups": groups,
        "sensitivity": sensitivity,
        "points": points,
    }


if __name__ == "__main__":
    result = summarize(json.loads((OUT / "benchmark.json").read_text(encoding="utf8")))
    (OUT / "summary.json").write_text(
        json.dumps(result, indent=2, ensure_ascii=False), encoding="utf8"
    )
