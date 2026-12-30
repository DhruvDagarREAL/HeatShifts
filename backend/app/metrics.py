"""Evaluate a room vector in input session order without consulting CP-SAT."""

from decimal import Decimal


def gate(d):
    p = d.policy
    if p.closure or any(s.period_id in p.prohibited_periods for s in d.sessions):
        return {
            "status": "BLOCKED_POLICY",
            "reason": "Closure or suspension covers scheduled sessions",
        }
    required = {(s.original_room_id, s.period_id) for s in d.sessions}
    times = {s.period_id for s in d.sessions}
    for r in d.rooms:
        if r.eligible and r.room_id not in p.prohibited_rooms:
            required.update(
                (r.room_id, t) for t in times.intersection(r.available_periods)
            )
    fresh = {
        (o.room_id, o.period_id)
        for o in d.indoor_temperature
        if o.age_minutes <= p.max_age_minutes
    }
    if required - fresh:
        return {"status": "MISSING_DATA", "missing_or_stale": sorted(required - fresh)}


def violations(d, plan):
    if len(plan) != len(d.sessions):
        return ["Assignment count mismatch"]
    rooms = {r.room_id: r for r in d.rooms}
    groups = {g.group_id: g for g in d.groups}
    used = set()
    errors = []
    moves = 0
    for s, a in zip(d.sessions, plan):
        label = f"{s.group_id}/{s.period_id}/{a}"
        if a not in rooms:
            errors.append(f"{label} unknown room")
            continue
        r, g = rooms[a], groups[s.group_id]
        if (a, s.period_id) in used:
            errors.append(f"{label} double booking")
        used.add((a, s.period_id))
        if a != s.original_room_id:
            moves += 1
            if s.fixed:
                errors.append(f"{label} fixed session moved")
        if not r.eligible or a in d.policy.prohibited_rooms:
            errors.append(f"{label} prohibited")
        if s.period_id not in r.available_periods:
            errors.append(f"{label} unavailable")
        if r.capacity < g.student_count:
            errors.append(f"{label} insufficient capacity")
        if g.accessibility_requirement and not r.accessibility_flag:
            errors.append(f"{label} inaccessible")
        if s.required_room_type not in r.facilities:
            errors.append(f"{label} missing facility")
    if moves > d.policy.max_moves:
        errors.append("Move limit exceeded")
    return errors


def evaluate(d, plan=None):
    blocked = gate(d)
    if blocked:
        return blocked
    if plan is None:
        plan = [s.original_room_id for s in d.sessions]
    errors = violations(d, plan)
    if errors:
        return {"status": "INVALID_INPUT", "violations": errors}
    temperatures = {
        (o.room_id, o.period_id): Decimal(str(o.value_c)) for o in d.indoor_temperature
    }
    durations = {p.period_id: p.duration_minutes for p in d.periods}
    exposure = {g.group_id: Decimal(0) for g in d.groups}
    reference = Decimal(str(d.reference_c))
    moves = 0
    for s, a in zip(d.sessions, plan):
        excess = max(0, temperatures[a, s.period_id] - reference)
        exposure[s.group_id] += durations[s.period_id] * excess
        moves += a != s.original_room_id
    total = sum(g.student_count * exposure[g.group_id] for g in d.groups)
    return {
        "status": "VALID",
        "rooms": plan,
        "group": {k: float(v / 60) for k, v in exposure.items()},
        "total": float(total / 60),
        "worst": float(max(exposure.values()) / 60),
        "mean": float(total / 60 / sum(g.student_count for g in d.groups)),
        "moves": moves,
    }
