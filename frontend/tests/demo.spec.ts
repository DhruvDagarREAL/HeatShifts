import { test, expect } from "@playwright/test";
test("school comparison uses local solver results", async ({ page }) => {
  const remote: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).hostname !== "127.0.0.1") remote.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Room 101 P2/ }).click();
  await expect(page.locator("aside")).toContainText("27.4°C");
  const solve = page.waitForResponse((r) => r.url().includes("/api/optimize"));
  await page.getByRole("button", { name: "Compare plans" }).click();
  const result = await (await solve).json();
  expect(result.status).toBe("OPTIMAL");
  await expect(page.locator(".pair")).toContainText("17.3");
  await expect(page.locator(".change")).toHaveCount(result.plan.moves);
  await page.getByLabel("School fixture").selectOption("tradeoff");
  await expect(page.locator(".stats")).toContainText("120");
  await page.getByLabel("Objective").selectOption("efficiency-first");
  await page.getByRole("button", { name: "Compare plans" }).click();
  await expect(page.locator(".pair")).toContainText("120");
  await expect(page.locator(".change")).toHaveCount(0);
  expect(remote).toEqual([]);
});
test("presets reset, block invalid plans and allow fresh edits", async ({
  page,
}) => {
  await page.goto("/");
  for (const [preset, status] of [
    ["Room unavailable", "OPTIMAL"],
    ["Insufficient capacity", "INFEASIBLE"],
    ["Missing measurement", "MISSING_DATA"],
    ["Authority closure", "BLOCKED_POLICY"],
  ]) {
    await page.getByText("Scenario studio").click();
    await page.getByText(preset, { exact: true }).click();
    await page.getByRole("button", { name: "Compare plans" }).click();
    await expect(page.locator("h2").first()).toContainText(status);
    if (status !== "OPTIMAL")
      await expect(page.locator(".pair")).toHaveCount(0);
  }
  await page.getByText("Scenario studio").click();
  await page.getByText("Reset scenario").click();
  await page.getByLabel("101 P1 °C").fill("28.25");
  await page.getByLabel("Move limit").fill("0");
  await page.getByRole("button", { name: "Compare plans" }).click();
  await expect(page.locator(".pair")).toContainText("3,536.2");
  await expect(page.locator(".change")).toHaveCount(0);
});
test("mobile fits the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.locator(".map").waitFor();
  for (const tab of ["Overview", "Scenario studio", "Compare plans"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    if (tab === "Compare plans") await page.locator(".pair").waitFor();
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(375);
  }
});
