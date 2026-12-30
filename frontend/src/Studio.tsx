import { type Data, reading, locked, label } from "./model";
type Props = { d: Data; original: Data; set: (v: Data) => void };
export function edits(d: Data, original: Data) {
  const list: string[] = [];
  if (d.policy.closure) list.push("Authority closure");
  if (d.policy.max_moves !== original.policy.max_moves)
    list.push(d.policy.max_moves + " moves allowed");
  d.rooms.forEach((r, i) => {
    let a = r.room_id;
    if (r.capacity !== original.rooms[i].capacity)
      list.push(label(a) + " capacity " + r.capacity);
    if (
      r.available_periods.length !== original.rooms[i].available_periods.length
    )
      list.push(label(a) + " unavailable");
    for (const { period_id: t } of d.periods)
      if (reading(d, a, t) !== reading(original, a, t))
        list.push(
          a +
            " " +
            t +
            " · " +
            (reading(d, a, t) === undefined
              ? "missing"
              : reading(d, a, t) + "°C"),
        );
  });
  return list;
}
export default function Studio({ d, original, set }: Props) {
  function edit(fn: (copy: Data) => void, base = d) {
    const next = structuredClone(base);
    fn(next);
    set(next);
  }
  const presets: Record<string, (x: Data) => void> = {
    "Room unavailable": (x) => {
      const available = x.rooms.filter(
        (room) => !locked(x, room) && room.available_periods.length,
      );
      const reserve = available.find(
        (room) => !x.sessions.some((s) => s.original_room_id === room.room_id),
      );
      const target = reserve ?? available.at(-1);
      if (target) target.available_periods = [];
    },
    "Insufficient capacity": (x) => {
      x.rooms.forEach((r) => (r.capacity = 1));
    },
    "Missing measurement": (x) => {
      x.indoor_temperature.shift();
    },
    "Authority closure": (x) => {
      x.policy.closure = true;
    },
  };
  return (
    <>
      <section className="card">
        <h2>Scenario presets</h2>
        <p>
          Each preset starts from the original fixture. Compare plans to apply
          edits.
        </p>
        <div className="actions">
          {Object.entries(presets).map(([name, fn]) => (
            <button key={name} onClick={() => edit(fn, original)}>
              {name}
            </button>
          ))}
          <button onClick={() => set(original)}>Reset scenario</button>
        </div>
      </section>
      <section className="card">
        <div className="between">
          <h2>Rooms and indoor readings · °C</h2>
          <label>
            Move limit{" "}
            <input
              type="number"
              min="0"
              value={d.policy.max_moves}
              onChange={(e) =>
                edit((x) => (x.policy.max_moves = Number(e.target.value)))
              }
            />
          </label>
        </div>
        <p>
          Uncheck a room to remove it for the day. Blank temperatures count as
          missing. Restricted rooms stay locked.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Available</th>
                <th>Seats</th>
                {d.periods.map((p) => (
                  <th key={p.period_id}>{p.period_id}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.rooms.map((r, i) => (
                <tr key={r.room_id}>
                  <th>
                    <label>
                      <input
                        type="checkbox"
                        disabled={locked(d, r)}
                        checked={!locked(d, r) && !!r.available_periods.length}
                        onChange={(e) =>
                          edit(
                            (x) =>
                              (x.rooms[i].available_periods = e.target.checked
                                ? original.rooms[i].available_periods
                                : []),
                          )
                        }
                      />
                      {label(r.room_id)}
                    </label>
                  </th>
                  <td>
                    <input
                      type="number"
                      min="1"
                      aria-label={r.room_id + " seats"}
                      value={r.capacity || ""}
                      onChange={(e) =>
                        edit(
                          (x) => (x.rooms[i].capacity = Number(e.target.value)),
                        )
                      }
                    />
                  </td>
                  {d.periods.map(({ period_id: t }) => {
                    const a = r.room_id,
                      match = (o: Data["indoor_temperature"][number]) =>
                        o.room_id === a && o.period_id === t;
                    return (
                      <td key={t}>
                        <input
                          type="number"
                          step="0.01"
                          aria-label={a + " " + t + " °C"}
                          placeholder="—"
                          value={reading(d, a, t) ?? ""}
                          onChange={(e) =>
                            edit((x) => {
                              x.indoor_temperature =
                                x.indoor_temperature.filter((o) => !match(o));
                              if (e.target.value !== "")
                                x.indoor_temperature.push({
                                  ...original.indoor_temperature.find(match)!,
                                  value_c: Number(e.target.value),
                                });
                            })
                          }
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
