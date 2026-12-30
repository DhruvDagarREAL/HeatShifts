from random import Random

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.app.main import app, fixture
from backend.app.metrics import evaluate
from backend.app.schemas import Scenario
from backend.app.solver import cp, optimize
from backend.verify import MODES, verify


@pytest.fixture
def d():
    return fixture("tradeoff")


def test_arithmetic(d):
    assert evaluate(d) == {
        "status": "VALID",
        "group": {"A": 0, "B": 8},
        "total": 120,
        "worst": 8,
        "mean": 120 / 45,
        "moves": 0,
        "rooms": ["C", "H", "C", "H"],
    }
    d.periods[1].duration_minutes = 30
    d.periods[1].end = "11:30"
    d.indoor_temperature[-1].value_c = 25.01
    assert evaluate(d)["group"]["B"] == 4.005
    verify(d)
    d.reference_c = 30
    for mode in MODES:
        plan = optimize(d, mode)["plan"]
        assert plan["total"] == plan["moves"] == plan["worst"] == 0


@pytest.mark.parametrize(
    "name,totals,worst",
    [
        ("tradeoff", [120, 180], [8, 4]),
        ("no-gain", [120, 120], [8, 4]),
        ("reserve", [75, 90], [5, 4]),
    ],
)
def test_examples(name, totals, worst):
    _, results = verify(fixture(name))
    assert [p["total"] for p in results.values()] == totals
    assert [p["worst"] for p in results.values()] == worst


@pytest.mark.parametrize(
    "field,value",
    [
        ("capacity", 29),
        ("accessibility_flag", False),
        ("facilities", []),
        ("eligible", False),
        ("available_periods", ["P2"]),
    ],
)
def test_fixed_conflict(d, field, value):
    setattr(d.rooms[0], field, value)
    assert evaluate(d)["status"] == "INVALID_INPUT"
    assert optimize(d, MODES[0])["status"] == "INFEASIBLE"


def test_checks(d):
    for rooms in ([], ["C", "H", "C", "C"], ["H", "C", "C", "H"], ["C", "H", "X", "C"]):
        assert evaluate(d, rooms)["status"] == "INVALID_INPUT"
    d.policy.max_moves = 1
    assert evaluate(d, ["C", "H", "H", "C"])["status"] == "INVALID_INPUT"
    assert optimize(d, MODES[1])["plan"]["moves"] == 0
    d.policy.prohibited_rooms = ["H"]
    assert optimize(d, MODES[0])["status"] == "INFEASIBLE"


def test_repair():
    d = fixture("reserve")
    d.rooms[1].available_periods = ["P1"]
    out = optimize(d, MODES[0])
    assert out["baseline"]["status"] == "INVALID_INPUT"
    assert out["plan"]["rooms"] == ["C", "H", "C", "R"]


def test_gate():
    d = fixture("reserve")
    d.indoor_temperature[-1].age_minutes = 31
    assert evaluate(d)["status"] == "MISSING_DATA"
    d.indoor_temperature.pop()
    assert optimize(d, MODES[1])["status"] == "MISSING_DATA"
    d.policy.prohibited_periods = ["P2"]
    assert evaluate(d)["status"] == "BLOCKED_POLICY"
    d.policy.prohibited_periods = []
    d.policy.closure = True
    assert optimize(d, MODES[0])["status"] == "BLOCKED_POLICY"


def test_timeout(d, monkeypatch):
    assert optimize(d, MODES[0], 0)["status"] == "UNKNOWN"
    solve = cp.CpSolver.solve

    def incumbent(self, model):
        assert solve(self, model) == cp.OPTIMAL
        return cp.FEASIBLE

    monkeypatch.setattr(cp.CpSolver, "solve", incumbent)
    out = optimize(d, MODES[1])
    assert out["status"] == "FEASIBLE" and not out["proven"]
    assert out["plan"]["status"] == "VALID"


@pytest.mark.parametrize(
    "section,key,bad",
    [
        ("rooms", "capacity", 0),
        ("groups", "student_count", -1),
        ("groups", "group_id", "A"),
        ("periods", "start", "10:00"),
        ("sessions", "original_room_id", "?"),
        ("sessions", "teacher_id", "T0"),
        ("indoor_temperature", "value_c", float("nan")),
        ("indoor_temperature", "value_c", 25.001),
        ("indoor_temperature", "source_type", "outdoor"),
        ("rooms", "eligible", "false"),
    ],
)
def test_invalid(d, section, key, bad):
    data = d.model_dump()
    data[section][-1][key] = bad
    with pytest.raises(ValidationError):
        Scenario.model_validate(data)


def test_random():
    rng = Random(42)
    for _ in range(60):
        d = fixture("reserve")
        for o in d.indoor_temperature:
            o.value_c = rng.randint(2300, 3100) / 100
        for s in d.sessions:
            s.fixed = rng.random() < 0.2
        d.policy.max_moves = rng.randrange(5)
        d.rooms[2].accessibility_flag = rng.choice([True, False])
        d.rooms[0].capacity = rng.choice([15, 30, 30])
        verify(d)


def test_ties():
    d = fixture("reserve")
    for o in d.indoor_temperature:
        o.value_c = 25
    d.rooms[1].available_periods = ["P1"]
    d.sessions[2].original_room_id = "H"
    assert len({tuple(optimize(d, MODES[0])["plan"]["rooms"]) for _ in range(5)}) == 1


def test_api():
    client = TestClient(app)
    assert "reserve" in client.get("/api/fixtures").json()
    data = client.get("/api/fixtures/reserve").json()
    assert client.post("/api/evaluate", json=data).json()["total"] == 120
    assert (
        client.post("/api/optimize?mode=efficiency-first", json=data).json()["plan"][
            "total"
        ]
        == 75
    )
    data["policy"]["closure"] = True
    assert client.post("/api/optimize", json=data).json()["status"] == "BLOCKED_POLICY"
    del data["policy"]
    assert client.post("/api/evaluate", json=data).json()["status"] == "INVALID_INPUT"
