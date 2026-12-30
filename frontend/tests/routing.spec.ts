import { test, expect } from "@playwright/test";

test("one public origin serves the UI, health check and prefixed API", async ({
  request,
}) => {
  const home = await request.get("/");
  expect(home.headers()["content-type"]).toContain("text/html");
  expect(await (await request.get("/health")).json()).toEqual({ status: "ok" });
  const fixture = await request.get("/api/fixtures/cedar");
  expect(fixture.ok()).toBe(true);
  const evaluate = await request.post("/api/evaluate", {
    data: await fixture.json(),
  });
  expect(await evaluate.json()).toMatchObject({ status: "VALID", worst: 34.7 });
  const missing = await request.get("/api/fixtures/unknown");
  expect(missing.status()).toBe(404);
  expect(await missing.json()).toEqual({ detail: "Unknown fixture" });
});
