import { useState } from "react";
import report from "../../experiments/results/summary.json";
import versions from "../../experiments/results/versions.json";
import csv from "../../experiments/results/benchmark.csv?url";
import json from "../../experiments/results/benchmark.json?url";
import inputs from "../../experiments/results/inputs.json?url";
import { fmt } from "./model";
import "./evidence.css";

const names = ["Original", "Efficiency", "Equity"];
const colors = ["#596875", "#af4c1d", "#27588c"];
const points = report.points;
const maxX = Math.max(1, ...points.map((p) => p.extra));
const maxY = Math.max(1, ...points.map((p) => p.gain));
const x = (v: number) => 50 + (v * 450) / maxX;
const y = (v: number) => 212 - (v * 185) / maxY;

function Plot() {
  const [idx, select] = useState(0);
  const point = points[idx];
  const high = Math.max(1, ...point.values.map((v) => v[1]));
  return (
    <section className="card">
      <div className="between">
        <h2>What does equity cost?</h2>
        <select
          aria-label="Benchmark case"
          value={idx}
          onChange={(e) => select(Number(e.target.value))}
        >
          {points.map((p, i) => (
            <option key={p.id} value={i}>
              {p.id}
            </option>
          ))}
        </select>
      </div>
      <p>
        Each dot compares the two optimized plans for one case. Higher means a
        larger drop for the worst class. Farther right means a larger increase
        in the total. Identical points overlap.
      </p>
      <div className="plotgrid">
        <div>
          <svg
            viewBox="0 0 540 258"
            role="img"
            aria-label="Worst-class reduction versus total increase, equity compared with efficiency"
          >
            <text x="12" y="13">
              Worst-class reduction (°C·h)
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <path d={"M50 " + y(t * maxY) + "h450"} stroke="#dfe4e9" />
                <text textAnchor="end" x="40" y={y(t * maxY) + 4}>
                  {fmt(t * maxY)}
                </text>
                <text textAnchor="middle" x={x(t * maxX)} y="232">
                  {fmt(t * maxX)}
                </text>
              </g>
            ))}
            {points.map((p, i) => (
              <circle
                key={p.id}
                cx={x(p.extra)}
                cy={y(p.gain)}
                r="5"
                onClick={() => select(i)}
                fill="#30669b"
                opacity=".64"
              >
                <title>
                  {p.id} · {p.extra} / {p.gain}
                </title>
              </circle>
            ))}
            <circle
              cx={x(point.extra)}
              cy={y(point.gain)}
              r="8"
              fill="none"
              stroke="#cc5320"
              strokeWidth="3"
              pointerEvents="none"
            />
            <text textAnchor="middle" x="275" y="254">
              Total increase (student-°C·h)
            </text>
          </svg>
          <p>
            <b>{point.id}</b> · Total increases by {fmt(point.extra)}{" "}
            student-°C·h and worst class drops by {fmt(point.gain)} °C·h.
          </p>
        </div>
        <div>
          <h3>Class exposure · °C·h</h3>
          <div className="row">
            {names.map((n, i) => (
              <b style={{ color: colors[i] }} key={n}>
                {i + 1}. {n}
              </b>
            ))}
          </div>
          {Object.keys(point.groups[0]).map((key) => (
            <div className="mini" key={key}>
              <b>{key}</b>
              <div>
                {point.groups.map((g: Record<string, number>, i) => (
                  <div key={i} title={names[i]}>
                    <div
                      style={{
                        width: (100 * g[key]) / high + "%",
                        background: colors[i],
                      }}
                    />
                  </div>
                ))}
              </div>
              <span>
                {point.groups
                  .map((g: Record<string, number>) => fmt(g[key]))
                  .join(" / ")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Evidence() {
  const [subset, set] = useState<keyof typeof report.groups>("All");
  const [eff, , eq] = report.groups.All;
  const costly = points.filter((p) => p.extra > 0 && p.gain > 0).length;
  return (
    <div className="evidence">
      <section className="card">
        <div className="between">
          <h2>Research findings</h2>
          <b>
            Synthetic · {report.n} of {report.attempted} cases compared
          </b>
        </div>
        <p>
          Can room changes reduce exposure with a fixed teaching schedule? We
          tested 30 synthetic days twice, with and without a spare library.
          These saved results stay separate from your scenario edits.
        </p>
        <div className="takeaways">
          <div>
            <strong>
              {eff.total.lower} / {report.n}
            </strong>
            Efficiency lowered the original total.
          </div>
          <div>
            <strong>
              {eq.worst.lower} / {report.n}
            </strong>
            Equity lowered the worst class versus efficiency.
          </div>
          <div>
            <strong>
              {costly} / {eq.worst.lower}
            </strong>
            Those gains came with a higher total.
          </div>
        </div>
        <p>
          All degree-hours use a 26 °C comparison reference unless specified.
          These paired cases represent one fictional school.
        </p>
      </section>
      {points.length > 0 && <Plot />}
      <section className="card">
        <div className="between">
          <h2>Paired comparisons</h2>
          <select
            aria-label="Comparison subset"
            value={subset}
            onChange={(e) => set(e.target.value as keyof typeof report.groups)}
          >
            {Object.keys(report.groups).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <p>
          Counts show lower / unchanged / higher for the first method relative
          to the second. Positive median reductions favor the first method.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Comparison</th>
                <th>Cases</th>
                <th>Total counts</th>
                <th>Median drop (student-°C·h)</th>
                <th>Worst counts</th>
                <th>Median drop (°C·h)</th>
              </tr>
            </thead>
            <tbody>
              {report.groups[subset].map((row) => (
                <tr key={row.pair}>
                  <th>{row.pair}</th>
                  <td>{row.total.n}</td>
                  {[row.total, row.worst].flatMap((v, i) => [
                    <td key={i}>
                      {v.lower} / {v.same} / {v.higher}
                    </td>,
                    <td key={i + 2}>{v.reduction[0] ?? "—"}</td>,
                  ])}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>All complete cases · median [range]</h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Method</th>
                <th>Total (student-°C·h)</th>
                <th>Worst (°C·h)</th>
                <th>Mean (°C·h)</th>
                <th>Moves</th>
                <th>Runtime (ms)</th>
              </tr>
            </thead>
            <tbody>
              {report.summary.map((row) => (
                <tr key={row.method}>
                  <th>{row.method}</th>
                  {row.metrics.map(([m, l, h], i) => (
                    <td key={i}>
                      {m} [{l}–{h}]
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>How sensitive are the rankings?</h2>
        <p>
          We held each schedule fixed, then recalculated exposure under each
          assumption. Alternating rooms in fixture order shift by +0.5 or −0.5
          °C. A different temperature pattern can reverse a ranking.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Assumption</th>
                <th>Equity has lower worst</th>
                <th>Tied</th>
                <th>Efficiency has lower worst</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries({
                Nominal: report.groups.All,
                ...report.sensitivity,
              }).map(([k, r]) => (
                <tr key={k}>
                  <th>{k}</th>
                  <td>{r[2].worst.lower}</td>
                  <td>{r[2].worst.same}</td>
                  <td>{r[2].worst.higher}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>Verification and downloads</h2>
        <p>
          {Object.entries(report.status)
            .map(
              ([m, s]) =>
                m +
                " · " +
                Object.entries(s)
                  .map(([k, v]) => v + " " + k)
                  .join(", "),
            )
            .join(" | ")}
        </p>
        <p>
          Excluded cases · {report.excluded.join(", ") || "None"}. Each returned
          assignment was checked independently. The controls below are separate.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Control</th>
                {names.map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(report.controls).map(([k, v]) => (
                <tr key={k}>
                  <th>{k}</th>
                  {v.map((s, i) => (
                    <td key={i}>{s}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Python {versions.python} · OR-Tools {versions.ortools} · CP-SAT single
          worker, seed 0, 10 s per optimization. Seeds 0–29 vary class sizes,
          constraints and temperatures. Run experiments.run_benchmarks and
          experiments.summarize as Python modules to reproduce.
        </p>
        <div className="actions">
          {[
            [csv, "benchmark.csv"],
            [json, "benchmark.json"],
            [inputs, "inputs.json"],
          ].map(([href, name]) => (
            <a key={name} href={href} download={name}>
              Download {name}
            </a>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>Sources and limits</h2>
        <p>
          UNICEF · January 2025 ·{" "}
          <a href="https://www.unicef.org/reports/learning-interrupted-global-snapshot-2024">
            Learning interrupted
          </a>{" "}
          describes climate-related school disruptions worldwide, including
          heatwaves.
        </p>
        <p>
          Bidassey-Manilal et al. · June 2016 ·{" "}
          <a href="https://www.mdpi.com/1660-4601/13/6/566">
            Classroom temperatures and self-reported symptoms
          </a>{" "}
          examines indoor readings and student reports in eight schools.
        </p>
        <p>
          These studies provide context. Neither supplied the simulated readings
          or validated HeatShift. Synthetic schedules omit travel time and local
          procedures. A pilot would require school approval, professional
          oversight and authorized room observations. No school pilot or health
          effects were measured.
        </p>
      </section>
    </div>
  );
}
