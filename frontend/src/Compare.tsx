import { type Data, type Result, fmt, reason, reading } from "./model";
export default function Compare({ d, out }: { d: Data; out?: Result }) {
  if (!out)
    return (
      <section className="card">
        <h2>Compare room assignments</h2>
        <p>Select an objective and choose Compare plans to run the solver.</p>
      </section>
    );
  const { plan, baseline } = out;
  const b = baseline?.status === "VALID" ? baseline : undefined;
  const peak = Math.max(b?.worst || 0, plan?.worst || 0, 0.001);
  return (
    <>
      <section className="card">
        <h2>
          {out.status} · {out.mode} · {out.runtime_ms} ms
        </h2>
        {!plan ? (
          <div className="warning">
            {reason(out)}{" "}
            {out.sessions_without_options
              ?.map((x) => "No room for " + x.join(" / "))
              .join(", ")}
          </div>
        ) : (
          <p>
            {out.status === "OPTIMAL"
              ? "Optimality proven"
              : "Verified feasible plan. Optimality unproven."}{" "}
            · Proven objectives {out.proven?.join(", ") || "none"} ·{" "}
            {plan.moves} of {d.policy.max_moves} moves
          </p>
        )}
        {baseline && !b && (
          <div className="warning">
            Original schedule invalid · {reason(baseline)}
          </div>
        )}
        <p>
          {d.assumptions.join(" ")} {d.policy.authority} · {d.reference_c}°C
          reference
        </p>
      </section>
      {plan && (
        <>
          <div className="pair">
            {[b, plan].map((m, index) => (
              <section className="card" key={index}>
                <h2>{index ? "Optimized" : "Original"} schedule</h2>
                {m && (
                  <p>
                    <b>{fmt(m.total)}</b> student-°C·h · Worst{" "}
                    <b>{fmt(m.worst)}</b> °C·h · Mean {fmt(m.mean)} °C·h
                  </p>
                )}
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Class</th>
                        {d.periods.map((p) => (
                          <th key={p.period_id}>{p.period_id}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {d.groups.map((g) => (
                        <tr key={g.group_id}>
                          <th>{g.group_id}</th>
                          {d.periods.map((p) => {
                            const i = d.sessions.findIndex(
                              (s) =>
                                s.group_id === g.group_id &&
                                s.period_id === p.period_id,
                            );
                            const original = d.sessions[i]?.original_room_id,
                              changed = !!index && plan.rooms[i] !== original;
                            return (
                              <td
                                key={p.period_id}
                                className={changed ? "changed" : ""}
                              >
                                {changed ? "* " : ""}
                                {m?.rooms[i] ?? original ?? "—"}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!!index && <small>* Room changed</small>}
              </section>
            ))}
          </div>
          <section className="card">
            <h2>Exposure by class · °C·h</h2>
            {d.groups.map((g) => (
              <div className="bars" key={g.group_id}>
                <b>Class {g.group_id}</b>
                <div>
                  {[b, plan].map((m, i) => {
                    if (!m) return null;
                    const value = m.group[g.group_id];
                    return (
                      <div key={i} className="bar">
                        <small>{i ? "Optimized" : "Original"}</small>
                        <div>
                          <div
                            style={{
                              width: (100 * value) / peak + "%",
                              background: i ? "#396697" : "#dc7845",
                            }}
                          />
                        </div>
                        <b>
                          {fmt(value)} {value === m.worst ? "· Worst" : ""}
                        </b>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
          <section className="card">
            <h2>Room changes ({plan.moves})</h2>
            <p>
              {plan.moves
                ? "Changes reflect the whole schedule. Individual sessions can gain exposure."
                : "The original schedule stays in place."}
            </p>
            {d.sessions.map((s, i) => {
              const a = plan.rooms[i],
                old = s.original_room_id,
                t = s.period_id;
              if (a === old) return null;
              const x = reading(d, old, t)!,
                y = reading(d, a, t)!,
                h = (v: number) => Math.max(0, v - d.reference_c);
              const delta =
                ((h(y) - h(x)) *
                  d.periods.find((p) => p.period_id === t)!.duration_minutes) /
                60;
              return (
                <div className="change" key={i}>
                  <b>
                    {s.group_id} · {t}
                  </b>
                  <span>
                    {old} ({x}°C) → {a} ({y}°C)
                  </span>
                  <span>
                    {delta > 0 ? "+" : ""}
                    {fmt(delta)} °C·h
                  </span>
                  <span>
                    Eligible ·{" "}
                    {
                      d.groups.find((g) => g.group_id === s.group_id)!
                        .student_count
                    }{" "}
                    / {d.rooms.find((r) => r.room_id === a)!.capacity} seats
                  </span>
                </div>
              );
            })}
          </section>
        </>
      )}
    </>
  );
}
