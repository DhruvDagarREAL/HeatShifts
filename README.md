# HeatShift

**How should six classes share one cooler library?** HeatShift lets a school administrator compare room assignments while keeping teachers and periods fixed. It shows how a lower school-wide total can leave one class with a disproportionate share of modeled heat exposure.

Built by Dhruv Dagar for HackTheCure · Environmental Development · [MIT license](LICENSE)

## Check it out!!
https://heatshift-hazel.vercel.app/

![HeatShift overview of the synthetic Cedar Grove school day](docs/overview.png)


## One school day, two priorities

| Cedar Grove plan | Total (student-degree-hours) | Worst class (degree-hours) | Room changes |
|---|---:|---:|---:|
| Original | 3,478.8 | 34.7 | 0 |
| Efficiency-first | 2,513.1 | 25.1 | 8 |
| Equity-aware | 2,668.7 | 17.3 | 8 |

These are synthetic indoor readings. The model cannot predict health outcomes, certify safety or authorize school operations. Closure orders and missing required readings block suggestions.

[Install the demo](#run-from-the-project-root) · [Experiment report](experiments/report.md) · [Methods](#calculation-and-verification)

## Vercel Services

Import this repository as one Vercel project. Set Root Directory to the repository root and leave project build overrides unset. The root [vercel.json](vercel.json) defines two independently built services.

| Public path | Service | Source |
|---|---|---|
| `/health` and `/api/*` | FastAPI backend | `backend/app/main.py` and `backend/fixtures/` |
| All remaining paths | Vite frontend | `frontend/src/` and bundled `frontend/results/` |

The browser calls relative URLs on the same origin. FastAPI receives the full API prefix. Neither service calls another from a server function, so no service bindings or API URL environment variables are required. FastAPI's interactive docs are available on standalone Uvicorn only. The public optimizer accepts unauthenticated requests and consumes compute.

Run from the repository root with Node, Python 3.12 and uv installed. On Windows, use a Linux checkout in WSL if the CLI cannot create build-cache symlinks.

```sh
npx --yes vercel@69.11.1 dev --local --listen 127.0.0.1:3147
```

Open http://127.0.0.1:3147. To run the browser suite against that local server, install frontend dependencies with `npm --prefix frontend ci` and use a second PowerShell terminal with Chrome installed.

```powershell
$env:HEATSHIFT_TEST_ORIGIN = "http://127.0.0.1:3147"
npm.cmd --prefix frontend test
Remove-Item Env:HEATSHIFT_TEST_ORIGIN
```

This test setting only selects the browser test target. Standalone Vite development uses a local proxy to Uvicorn on port 8000. Production uses project rewrites.

Open **Evidence** to inspect the saved synthetic experiment, filter cases, compare class exposures and download the complete data. The [experiment report](experiments/report.md) explains the trade-offs and [protocol](experiments/protocol.md) describes the paired design.

## Reproduce the evidence

After installing dependencies below, run from the project root. The first two commands replace the saved results. The frontend bundles them at build time. The written report describes the recorded run.

```powershell
.venv\Scripts\python -m experiments.run_benchmarks
.venv\Scripts\python -m experiments.summarize
.venv\Scripts\python -m pytest -q
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend test
```

The CSV and JSON contain the same 192 method records, including four controls per method. Blank violation fields indicate no assignment to check. Sensitivity pairs contain total and worst-class proxies in that order. Positive reduction percentages mean lower exposure relative to the original, with undefined percentages left blank. The Evidence tab works offline. Following an external citation requires internet access.

## Run from the project root

On Windows, install Git, Python 3.12, uv and Node.js with npm (tested with Node 26). The browser tests also use installed Chrome. Run once in PowerShell.

```powershell
git clone https://github.com/DhruvDagarREAL/HeatShifts.git
Set-Location HeatShifts
uv venv --python 3.12
uv pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
```

The frontend build uses Node.js and npm. The Windows demo runs offline after setup. Double-click **HeatShift.cmd** and visit http://127.0.0.1:8137. Stop it with Ctrl+C in its terminal.

1. Select a room and period on the Cedar Grove School heatmap. The library is the shared cooler room. The studio is prohibited.
2. Select Equity-aware or Efficiency-first and click **Compare plans**. Inspect the two schedules, class bars and room changes. Runtime covers the server-side optimization request, including checks.
3. In **Scenario studio**, remove the library, edit readings or try a preset. Compare again. Each preset restores the original inputs before applying its changes. Reset scenario restores all defaults. Edits are in memory and disappear when switching schools or refreshing.
4. Select the school name to try the smaller fixtures. A room outage can make a fixed session impossible.

Run the Chrome browser tests with `npm.cmd --prefix frontend test` after building. They use a separate local server on port 8138. Rebuild after frontend changes. For active development start the backend below and run `npm.cmd --prefix frontend run dev` in another terminal.

The following commands work offline after installation. The last starts the built app on port 8000 with interactive API documentation at http://127.0.0.1:8000/docs.

```powershell
.venv\Scripts\python -m pytest -q
.venv\Scripts\python -m backend.verify
.venv\Scripts\python -m uvicorn backend.app.main:app
```

In another PowerShell window

```powershell
$base = 'http://127.0.0.1:8000/api'
$case = (Invoke-WebRequest -UseBasicParsing "$base/fixtures/tradeoff").Content
Invoke-RestMethod "$base/evaluate" -Method Post -ContentType application/json -Body $case
Invoke-RestMethod "$base/optimize?mode=equity-aware" -Method Post -ContentType application/json -Body $case
```

## Contract

GET /health checks availability. GET /api/fixtures lists IDs. GET /api/fixtures/{id} returns a version 1 scenario. Both POST routes take that same JSON body. See [example](backend/fixtures/reserve.json) and [schema](backend/app/schemas.py).

Use anonymous IDs and a single day of non-overlapping HH:MM periods. Each group has at least one session. A teacher or group can appear only once per period. Rooms list supported session types in facilities. The policy limits total changed sessions relative to original_room_id. Each change counts once, so a swap costs two moves. Fixed sessions retain their rooms.

Closure or a suspended teaching period returns BLOCKED_POLICY. All original rooms and every available, eligible, non-prohibited room during scheduled periods require a matching synthetic indoor observation. Ages are simulated at scenario creation. Missing readings or ages above max_age_minutes return MISSING_DATA. No estimates fill gaps. Malformed requests return HTTP 422 with INVALID_INPUT.

Evaluation returns VALID with metrics or INVALID_INPUT with assignment violations. Optimization may repair an invalid assignment while enforcing every restriction. The baseline remains labeled separately. Output rooms follow input session order. Only OPTIMAL proves every objective. FEASIBLE includes a verified incumbent and lists proven objectives. UNKNOWN means no plan was established within the solver budget. Only CP-SAT can return INFEASIBLE. Sessions with no options are diagnostic clues, and joint conflicts can occur even if that list is empty.

## Calculation and verification

Each session adds hours times positive degrees Celsius above reference_c to its group. Group and worst values are degree-hours. Total is the sum weighted by group size in student-degree-hours. Mean divides total by student count. The reference is a comparison parameter.

Inputs accept temperatures from -100 to 100 °C with up to two decimal places. CP-SAT uses integer hundredths of a degree times minutes (6,000 units per degree-hour). One group cannot exceed 1,440 minutes times 20,000 hundredths in one day. An independent checker validates assignments and recomputes metrics with decimal arithmetic.

- efficiency-first minimizes total, then moves.
- equity-aware (default) minimizes worst, then total, then moves.

Each proven optimum becomes an equality for the next solve. Sorted room options, one worker and a fixed seed make ties reproducible for the same input and solver build. The shared ten-second search limit can affect unfinished results.

The verification command enumerates all room vectors for each fixture, checks feasibility outside CP-SAT and compares full objective tuples. Tests also cover 60 seeded random variants.

| Synthetic case | Baseline total | Efficiency total / worst | Equity total / worst |
|---|---:|---:|---:|
| tradeoff | 120 | 120 / 8 | 180 / 4 |
| no-gain | 120 | 120 / 8 | 120 / 4 |
| reserve | 120 | 75 / 5 | 90 / 4 |

In tradeoff, the smaller class spends both hours four degrees above reference. Swapping rooms in hour two spreads those degree-hours across both classes. The larger class now spends one hour above reference, increasing the weighted total. Equal class sizes remove that increase in no-gain. The reserve case adds a third room.

## Credits

Solo project by Dhruv Dagar. OpenAI Codex assisted with implementation, testing, experiment execution, documentation and demo preparation. The optimization engine runs locally without an AI service. See [third-party notices](docs/NOTICES.txt) for the frontend libraries, icons and font. Source links and study limits appear in the [report](experiments/report.md).
