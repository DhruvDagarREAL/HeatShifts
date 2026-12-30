import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  BookOpen,
  FlaskConical,
  LayoutDashboard,
  Columns2,
  SlidersHorizontal,
  Waves,
  ChartScatter,
} from "lucide-react";
import { api, type Data, type Plan, type Result } from "./model";
import Overview from "./Overview";
import Evidence from "./Evidence";
import Studio, { edits } from "./Studio";
import Compare from "./Compare";
import "@fontsource-variable/inter";
import "./style.css";
function App() {
  const pages = [
    "Overview",
    "Plan comparison",
    "Scenario studio",
    "Evidence",
    "Methods",
  ];
  const [page, go] = useState(0),
    [all, fixtures] = useState<Data[]>([]),
    [d, set] = useState<Data>(),
    [b, baseline] = useState<Plan>(),
    [out, result] = useState<Result>(),
    [mode, objective] = useState("equity-aware"),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function run(work: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await work();
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  async function load(x: Data) {
    const plan = await api<Plan>("evaluate", x);
    set(x);
    baseline(plan);
    result(undefined);
    go(0);
  }
  function init() {
    run(async () => {
      const ids = await api<string[]>("fixtures");
      const data = await Promise.all(
        ids.map((id) => api<Data>("fixtures/" + id)),
      );
      fixtures(data);
      await load(data[0]);
    });
  }
  useEffect(init, []);
  if (!d)
    return (
      <main>
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={init}>Retry</button>
          </>
        ) : (
          "Loading school…"
        )}
      </main>
    );
  const original = all.find((x) => x.scenario_id === d.scenario_id)!;
  const changes = edits(d, original);
  function navigate(i: number) {
    if (i === 0 && !b)
      run(async () => {
        baseline(await api<Plan>("evaluate", d));
        go(i);
      });
    else go(i);
  }
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            <Waves />
            HeatShift
          </div>
          <nav aria-label="HeatShift">
            {pages.map((name, i) => {
              const Icon = [
                LayoutDashboard,
                Columns2,
                SlidersHorizontal,
                ChartScatter,
                BookOpen,
              ][i];
              return (
                <button
                  key={i}
                  disabled={busy}
                  aria-current={page === i ? "page" : undefined}
                  onClick={() => navigate(i)}
                >
                  <Icon size={17} />
                  {name}
                </button>
              );
            })}
          </nav>
        </div>
      </header>
      <main>
        <h1 className="sr-only">HeatShift · {pages[page]}</h1>
        <div className="sr-only" role="status">
          {busy
            ? "Working"
            : pages[page] + (page === 1 && out ? " " + out.status : "")}
        </div>
        {page === 3 ? (
          <Evidence />
        ) : (
          <>
            <div className="between heading">
              <div>
                <div className="title">
                  {d.name}
                  <ChevronDown />
                  <select
                    disabled={busy}
                    value={d.scenario_id}
                    aria-label="School fixture"
                    onChange={(e) =>
                      run(() =>
                        load(
                          all.find((x) => x.scenario_id === e.target.value)!,
                        ),
                      )
                    }
                  >
                    {all.map((x) => (
                      <option key={x.scenario_id} value={x.scenario_id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="row meta">
                  <CalendarDays size={15} />
                  {new Date(d.scenario_date + "T00:00").toLocaleDateString(
                    "en-US",
                    { month: "long", day: "numeric", year: "numeric" },
                  )}
                  <span>
                    <FlaskConical size={14} /> Synthetic data
                  </span>
                </div>
              </div>
              <div className="actions">
                <select
                  aria-label="Objective"
                  value={mode}
                  disabled={busy}
                  onChange={(e) => {
                    objective(e.target.value);
                    result(undefined);
                  }}
                >
                  <option value="equity-aware">Equity-aware</option>
                  <option value="efficiency-first">Efficiency-first</option>
                </select>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const x = await api<Result>("optimize?mode=" + mode, d);
                      result(x);
                      baseline(x.baseline);
                      go(1);
                    })
                  }
                >
                  {busy ? "Working…" : "Compare plans"} <ArrowRight size={17} />
                </button>
              </div>
            </div>
            {error && (
              <div role="alert" className="warning">
                {error}
              </div>
            )}
            {!!changes.length && (
              <div className="warning">
                Scenario edits · {changes.join(" · ")}
              </div>
            )}
            {page === 0 && b && <Overview key={d.scenario_id} d={d} b={b} />}
            {page === 1 && <Compare d={d} out={out} />}
            {page === 2 && (
              <fieldset disabled={busy}>
                <Studio
                  d={d}
                  original={original}
                  set={(x) => {
                    set(x);
                    baseline(undefined);
                    result(undefined);
                    fail("");
                  }}
                />
              </fieldset>
            )}
            {page === 4 && (
              <section className="card methods">
                <h2>How HeatShift compares rooms</h2>
                <p>
                  For each session, multiply hours by degrees above{" "}
                  {d.reference_c}
                  °C. Add these degree-hours for each class. The reference is a
                  mathematical comparison point.
                </p>
                <p>
                  The worst class has the highest sum. Total exposure weights
                  each class sum by its student count. Divide by enrollment for
                  the student-weighted mean.
                </p>
                <p>
                  Equity-aware minimizes the worst class first. Both modes then
                  minimize total exposure and finally moves. One changed session
                  counts as one move. A swap counts twice.
                </p>
                <h3>Inputs and restrictions</h3>
                <p>
                  {d.sources.join(" · ")} · {d.policy.authority}.{" "}
                  {d.assumptions.join(" ")}
                </p>
                <p>
                  CP-SAT keeps teachers and periods fixed. A separate checker
                  verifies room eligibility, capacity, accessibility,
                  facilities, occupancy and move limits. Missing required
                  readings or an authority closure prevent a recommendation.
                </p>
                <p>
                  These fictional inputs omit humidity, radiant heat, airflow,
                  activity and individual physiology. Results cannot predict
                  illness or authorize school operations.
                </p>
              </section>
            )}
          </>
        )}
        <footer>
          Planning proxy only · No health prediction or safety certification{" "}
          <button
            onClick={() => {
              go(4);
              window.scrollTo(0, 0);
            }}
          >
            Methods & limitations
          </button>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
