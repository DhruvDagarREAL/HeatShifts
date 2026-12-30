import { useState } from "react";
import {
  LockKeyhole,
  Users,
  ArrowRightLeft,
  ShieldCheck,
  ChartNoAxesColumn,
  DoorOpen,
  Clock,
  Accessibility,
  Database,
  Grid2X2,
} from "lucide-react";
import {
  type Data,
  type Plan,
  fmt,
  reading,
  locked,
  label,
  reason,
} from "./model";
const palette = [
  "#fff4de",
  "#ffe8c2",
  "#ffdaaa",
  "#ffc591",
  "#ffae78",
  "#f8905d",
  "#ec7244",
  "#bb4924",
  "#a63920",
];
function tone(v: number) {
  return Math.max(0, Math.min(8, Math.floor(v - 25)));
}
export default function Overview({ d, b }: { d: Data; b: Plan }) {
  const [[a, t], pick] = useState([
    d.rooms[Math.min(3, d.rooms.length - 1)].room_id,
    d.periods[Math.min(3, d.periods.length - 1)].period_id,
  ]);
  const r = d.rooms.find((x) => x.room_id === a)!,
    p = d.periods.find((x) => x.period_id === t)!;
  const valid = b.status === "VALID";
  const occupant = (id: string, time: string) =>
    d.sessions.find((s) => s.original_room_id === id && s.period_id === time)
      ?.group_id;
  const off = (room: typeof r, time: string) =>
    locked(d, room) ||
    !room.available_periods.includes(time) ||
    d.policy.closure ||
    d.policy.prohibited_periods.includes(time);
  const active = occupant(a, t);
  const temps = d.periods.map((x) => reading(d, a, x.period_id));
  const hi = Math.max(...temps.map((v) => v ?? -100)),
    lo = Math.min(...temps.map((v) => v ?? 100));
  const points = temps.map((v, i) => [
    14 + (252 * i) / Math.max(1, temps.length - 1),
    v === undefined ? 0 : 72 - (52 * (v - lo)) / Math.max(hi - lo, 0.1),
  ]);
  const worst = valid
    ? Object.keys(b.group)
        .filter((k) => b.group[k] === b.worst)
        .join(", ")
    : "";
  return (
    <>
      {!valid && (
        <div className="warning">
          {b.status} · {reason(b)}
        </div>
      )}
      <section className="stats">
        {[
          [
            ChartNoAxesColumn,
            "Total exposure",
            valid ? fmt(b.total) : "—",
            "student-°C·h",
            valid ? fmt(b.mean) + " °C·h per student" : "Unavailable",
          ],
          [
            Users,
            "Worst class",
            valid ? fmt(b.worst) : "—",
            "°C·h",
            valid ? "Class " + worst : "Unavailable",
          ],
          [
            ShieldCheck,
            "Constraint violations",
            valid ? "0" : (b.violations?.length ?? "—"),
            "",
            valid ? "All constraints met" : "Check scenario",
          ],
          [
            ArrowRightLeft,
            "Room moves",
            valid ? fmt(b.moves) : "—",
            "",
            "Original schedule",
          ],
        ].map(([Icon, title, value, unit, sub]: any) => (
          <article key={title}>
            <div className="row">
              <i>
                <Icon size={18} />
              </i>
              {title}
            </div>
            <strong>{value}</strong> {unit}
            <small>{sub}</small>
          </article>
        ))}
      </section>
      <div className="overview">
        <section className="card map">
          <div className="between">
            <h2>
              <Grid2X2 />
              Room heatmap
            </h2>
            <div className="legend">
              ≤25°C
              <span>
                {palette.map((c) => (
                  <u key={c} style={{ background: c }} />
                ))}
              </span>
              33°C+
            </div>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Room</th>
                  {d.periods.map((x) => (
                    <th key={x.period_id}>
                      {x.period_id}
                      <small>{x.start}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.rooms.map((room) => (
                  <tr key={room.room_id}>
                    <th>{label(room.room_id)}</th>
                    {d.periods.map((x) => {
                      let id = room.room_id,
                        time = x.period_id,
                        v = reading(d, id, time),
                        group = occupant(id, time),
                        restricted = off(room, time);
                      const temp =
                        v === undefined
                          ? "—"
                          : v.toFixed(
                              Math.max(1, String(v).split(".")[1]?.length || 0),
                            ) + "°";
                      const occupancy = group ? "Class " + group : "Empty";
                      return (
                        <td key={time}>
                          <button
                            aria-label={
                              label(id) +
                              " " +
                              time +
                              " " +
                              (restricted
                                ? "restricted"
                                : temp +
                                  " " +
                                  occupancy +
                                  (v === undefined
                                    ? " missing reading"
                                    : " Celsius"))
                            }
                            aria-pressed={id === a && time === t}
                            onClick={() => pick([id, time])}
                            className={restricted ? "off" : "tile"}
                            style={
                              restricted || v === undefined
                                ? {}
                                : {
                                    background: palette[tone(v)],
                                    color: tone(v) >= 7 ? "white" : "#382013",
                                  }
                            }
                          >
                            {restricted ? (
                              <>
                                <LockKeyhole size={14} />
                                <small>Restricted</small>
                              </>
                            ) : (
                              <>
                                {temp}
                                <small>{occupancy}</small>
                              </>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            {d.rooms.length} rooms · {d.periods.length} periods ·{" "}
            {d.groups.reduce((n, g) => n + g.student_count, 0)} students ·
            Original schedule
          </small>
        </section>
        <aside className="card" aria-live="polite">
          <h2>
            <DoorOpen />
            {label(a)}
          </h2>
          <p>
            {t} · {p.start} – {p.end}
          </p>
          <div className="reading">
            <strong>{reading(d, a, t) ?? "—"}°C</strong>
            <span>{active ? "Class " + active : "Empty"}</span>
          </div>
          <h3>Temperature by period</h3>
          <svg
            viewBox="0 0 280 104"
            role="img"
            aria-label="Indoor temperature trend"
          >
            {[20, 46, 72].map((y) => (
              <path
                key={y}
                d={"M14 " + y + "h252"}
                stroke="#e2e6eb"
                strokeDasharray="3 3"
              />
            ))}
            {temps.every((x) => x !== undefined) && (
              <>
                <polygon
                  points={"14,81 " + points.join(" ") + " 266,81"}
                  fill="#fcede2"
                  opacity=".7"
                />
                <polyline
                  points={points.join(" ")}
                  stroke="#df6736"
                  fill="none"
                  strokeWidth="2.5"
                />
              </>
            )}
            {points.map(([x, y], i) => (
              <g key={i}>
                {temps[i] !== undefined && (
                  <circle
                    cx={x}
                    cy={y}
                    r={d.periods[i].period_id === t ? 5 : 3}
                    stroke="#d85321"
                    strokeWidth="2"
                    fill={d.periods[i].period_id === t ? "#d85321" : "white"}
                  />
                )}
                <text
                  x={x}
                  y="99"
                  textAnchor="middle"
                  fontSize="11"
                  fill="#566174"
                >
                  {d.periods[i].period_id}
                </text>
              </g>
            ))}
          </svg>
          <div className="details">
            {[
              [Users, "Capacity", r.capacity + " seats"],
              [
                Accessibility,
                "Accessible",
                r.accessibility_flag ? "Yes" : "No",
              ],
              [Clock, "Availability", off(r, t) ? "Restricted" : "Available"],
              [Database, "Source", "Synthetic indoor"],
            ].map(([Icon, k, v]: any) => (
              <div className="between" key={k}>
                <span className="row">
                  <Icon size={16} />
                  {k}
                </span>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <p>Reference temperature · {d.reference_c}°C</p>
        </aside>
      </div>
    </>
  );
}
