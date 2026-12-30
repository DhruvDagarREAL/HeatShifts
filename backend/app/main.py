from pathlib import Path
from time import perf_counter

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .metrics import evaluate
from .schemas import Mode, Scenario
from .solver import optimize

app = FastAPI(title="HeatShift", version="1")
fixtures = {
    p.stem: p
    for p in sorted(
        (Path(__file__).resolve().parents[2] / "data" / "fixtures").glob("*.json")
    )
}


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse(
        status_code=422,
        content={
            "status": "INVALID_INPUT",
            "errors": [
                {"location": e["loc"], "message": e["msg"]} for e in exc.errors()
            ],
        },
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/fixtures")
def index():
    return list(fixtures)


@app.get("/api/fixtures/{fixture_id}")
def fixture(fixture_id: str):
    if fixture_id not in fixtures:
        raise HTTPException(404, "Unknown fixture")
    return Scenario.model_validate_json(fixtures[fixture_id].read_bytes())


@app.post("/api/evaluate")
def baseline(scenario: Scenario):
    return evaluate(scenario)


@app.post("/api/optimize")
def solve(scenario: Scenario, mode: Mode = "equity-aware"):
    start = perf_counter()
    result = optimize(scenario, mode)
    return {**result, "runtime_ms": round((perf_counter() - start) * 1000, 2)}


dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
