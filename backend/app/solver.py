from collections import defaultdict
from time import monotonic

from ortools.sat.python import cp_model as cp

from .metrics import evaluate
from .schemas import Mode, Scenario


def optimize(d: Scenario, mode: Mode, seconds=10):
    if mode not in ("equity-aware", "efficiency-first"):
        raise ValueError("Unknown objective")
    baseline = evaluate(d)
    if baseline["status"] in ("BLOCKED_POLICY", "MISSING_DATA"):
        return baseline
    result = {"mode": mode, "baseline": baseline, "proven": []}
    model = cp.CpModel()
    groups = {g.group_id: g for g in d.groups}
    duration = {p.period_id: p.duration_minutes for p in d.periods}
    # Inputs have at most two decimal places. Round only to remove float noise.
    cost = {
        (o.room_id, o.period_id): duration[o.period_id]
        * max(0, round(o.value_c * 100) - round(d.reference_c * 100))
        for o in d.indoor_temperature
    }
    occupancy = defaultdict(list)
    exposure = defaultdict(list)
    changes = []
    choices = []
    conflicts = []
    for i, s in enumerate(d.sessions):
        g = groups[s.group_id]
        options = {}
        for r in sorted(d.rooms, key=lambda r: r.room_id):
            a = r.room_id
            if (
                r.eligible
                and a not in d.policy.prohibited_rooms
                and s.period_id in r.available_periods
                and r.capacity >= g.student_count
                and (r.accessibility_flag or not g.accessibility_requirement)
                and s.required_room_type in r.facilities
                and (not s.fixed or a == s.original_room_id)
            ):
                x = model.new_bool_var(f"x_{i}_{a}")
                options[a] = x
                occupancy[a, s.period_id].append(x)
                exposure[s.group_id].append(cost[a, s.period_id] * x)
                if a != s.original_room_id:
                    changes.append(x)
        if not options:
            conflicts.append([s.group_id, s.period_id])
        model.add_exactly_one(list(options.values()))
        choices.append(options)
    for xs in occupancy.values():
        model.add_at_most_one(xs)
    moves = sum(changes)
    model.add(moves <= min(d.policy.max_moves, len(d.sessions)))
    total = sum(g.student_count * sum(exposure[g.group_id]) for g in d.groups)
    objectives = []
    if mode == "equity-aware":
        worst = model.new_int_var(0, 1440 * 20000, "worst")
        for g in d.groups:
            model.add(worst >= sum(exposure[g.group_id]))
        objectives.append(("worst", worst))
    objectives.extend([("total", total), ("moves", moves)])
    solver = cp.CpSolver()
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = 0
    deadline = monotonic() + seconds
    for name, objective in objectives:
        model.minimize(objective)
        solver.parameters.max_time_in_seconds = max(0, deadline - monotonic())
        status = solver.solve(model)
        if status == cp.INFEASIBLE and "plan" not in result:
            return dict(
                **result,
                status="INFEASIBLE",
                sessions_without_options=conflicts,
                reason="No joint assignment satisfies all restrictions and the move limit",
            )
        if status == cp.UNKNOWN:
            return dict(
                **result,
                status="FEASIBLE" if "plan" in result else "UNKNOWN",
                unfinished=name,
            )
        if status not in (cp.OPTIMAL, cp.FEASIBLE):
            raise RuntimeError("Unexpected solver status")
        rooms = [next(a for a, x in row.items() if solver.value(x)) for row in choices]
        checked = evaluate(d, rooms)
        if checked["status"] != "VALID":
            raise RuntimeError("Independent verification failed")
        result["plan"] = checked
        if status == cp.FEASIBLE:
            return dict(**result, status="FEASIBLE", unfinished=name)
        result["proven"].append(name)
        model.add(objective == solver.value(objective))
    return dict(**result, status="OPTIMAL")
