from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator


def precise(v):
    if Decimal(str(v)).as_tuple().exponent < -2:
        raise ValueError("Use at most two decimal places")
    return v


Temp = Annotated[
    float, Field(ge=-100, le=100, allow_inf_nan=False), AfterValidator(precise)
]
ID = Annotated[str, Field(min_length=1, max_length=120)]
Size = Annotated[int, Field(gt=0, le=10000)]
Mode = Literal["efficiency-first", "equity-aware"]


class Record(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)


class Group(Record):
    group_id: ID
    student_count: Size
    accessibility_requirement: bool


class Room(Record):
    room_id: ID
    capacity: Size
    accessibility_flag: bool
    available_periods: list[ID]
    eligible: bool
    facilities: list[ID]


Clock = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


def minutes(t):
    return int(t[:2]) * 60 + int(t[3:])


class Period(Record):
    period_id: ID
    duration_minutes: Size
    start: Clock
    end: Clock


class Session(Record):
    group_id: ID
    period_id: ID
    teacher_id: ID
    required_room_type: ID
    original_room_id: ID
    fixed: bool


class Reading(Record):
    room_id: ID
    period_id: ID
    value_c: Temp
    source_type: Literal["synthetic_indoor"]
    scenario_id: ID
    age_minutes: int = Field(ge=0)


class Policy(Record):
    closure: bool
    prohibited_rooms: list[ID]
    prohibited_periods: list[ID]
    max_moves: int = Field(ge=0)
    max_age_minutes: int = Field(ge=0)
    authority: ID


def unique(items):
    values = list(items)
    if len(values) != len(set(values)):
        raise ValueError("Duplicate ID or booking key")
    return set(values)


class Scenario(Record):
    scenario_date: str | None = Field(
        default=None, pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"
    )
    version: Literal["1"]
    scenario_id: ID
    name: ID
    synthetic: bool
    sources: list[ID] = Field(min_length=1)
    assumptions: list[ID] = Field(min_length=1)
    reference_c: Temp
    groups: list[Group] = Field(min_length=1, max_length=100)
    rooms: list[Room] = Field(min_length=1, max_length=100)
    periods: list[Period] = Field(min_length=1, max_length=24)
    sessions: list[Session] = Field(min_length=1)
    indoor_temperature: list[Reading]
    policy: Policy

    @model_validator(mode="after")
    def check(self):
        if not self.synthetic:
            raise ValueError("Only synthetic scenarios are supported")
        groups = unique(g.group_id for g in self.groups)
        rooms = unique(r.room_id for r in self.rooms)
        periods = unique(p.period_id for p in self.periods)
        end = 0
        for p in sorted(self.periods, key=lambda p: p.start):
            if (
                minutes(p.start) < end
                or minutes(p.end) - minutes(p.start) != p.duration_minutes
            ):
                raise ValueError("Overlapping periods or duration mismatch")
            end = minutes(p.end)
        if (
            not unique(self.policy.prohibited_rooms) <= rooms
            or not unique(self.policy.prohibited_periods) <= periods
        ):
            raise ValueError("Unknown policy reference")
        for r in self.rooms:
            if not unique(r.available_periods) <= periods:
                raise ValueError("Unknown room availability period")
        unique((s.group_id, s.period_id) for s in self.sessions)
        unique((s.teacher_id, s.period_id) for s in self.sessions)
        if {s.group_id for s in self.sessions} != groups:
            raise ValueError(
                "Every group must have sessions and every session a known group"
            )
        for s in self.sessions:
            if s.period_id not in periods or s.original_room_id not in rooms:
                raise ValueError("Unknown session reference")
        unique((o.room_id, o.period_id) for o in self.indoor_temperature)
        for o in self.indoor_temperature:
            if (
                o.room_id not in rooms
                or o.period_id not in periods
                or o.scenario_id != self.scenario_id
            ):
                raise ValueError("Invalid observation reference")
        return self
