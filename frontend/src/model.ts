export type Room = {
  room_id: string;
  capacity: number;
  accessibility_flag: boolean;
  available_periods: string[];
  eligible: boolean;
};
export type Data = {
  scenario_id: string;
  name: string;
  scenario_date: string;
  reference_c: number;
  assumptions: string[];
  sources: string[];
  groups: { group_id: string; student_count: number }[];
  rooms: Room[];
  periods: {
    period_id: string;
    start: string;
    end: string;
    duration_minutes: number;
  }[];
  sessions: {
    group_id: string;
    period_id: string;
    original_room_id: string;
    fixed: boolean;
  }[];
  indoor_temperature: {
    room_id: string;
    period_id: string;
    value_c: number;
    source_type: string;
    scenario_id: string;
    age_minutes: number;
  }[];
  policy: {
    closure: boolean;
    prohibited_rooms: string[];
    prohibited_periods: string[];
    max_moves: number;
    authority: string;
  };
};
export type Status = {
  status: string;
  reason?: string;
  violations?: string[];
  missing_or_stale?: string[][];
  sessions_without_options?: string[][];
};
export type Plan = Status & {
  group: Record<string, number>;
  total: number;
  worst: number;
  mean: number;
  moves: number;
  rooms: string[];
};
export type Result = Status & {
  plan?: Plan;
  baseline?: Plan;
  mode: string;
  proven?: string[];
  runtime_ms: number;
};
export const fmt = (x: number) =>
  x.toLocaleString("en-US", { maximumFractionDigits: 4 });
export const reading = (d: Data, a: string, t: string) =>
  d.indoor_temperature.find((o) => o.room_id === a && o.period_id === t)
    ?.value_c;
export const locked = (d: Data, r: Room) =>
  !r.eligible || d.policy.prohibited_rooms.includes(r.room_id);
export const label = (a: string) => (/^\d+$/.test(a) ? "Room " + a : a);
export const reason = (s: Status) =>
  s.reason ||
  s.violations?.join(" · ") ||
  s.missing_or_stale?.map((x) => x.join(" / ")).join(", ") ||
  "The solver did not establish a plan in time. Feasibility is unknown.";
export async function api<T>(path: string, body?: Data): Promise<T> {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.ok) {
    const e = await r.json();
    throw new Error(
      e.errors
        ?.map((x: any) => x.location.join(" / ") + " " + x.message)
        .join(", ") || "Request failed. Check the local server.",
    );
  }
  return r.json();
}
