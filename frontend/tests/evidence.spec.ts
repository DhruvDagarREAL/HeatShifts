import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("evidence explores the archived data and exports original files", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Evidence" }).click();
  await expect(page.locator(".takeaways")).toContainText("28 / 60");
  await page
    .getByLabel("Benchmark case")
    .selectOption({ label: "day-04-open" });
  await expect(page.locator(".plotgrid")).toContainText("day-04-open");
  await page.getByLabel("Comparison subset").selectOption("uniform");
  await expect(page.locator(".evidence table").first()).toContainText(
    "0 / 10 / 0",
  );
  for (const name of ["benchmark.csv", "benchmark.json", "inputs.json"]) {
    const pending = page.waitForEvent("download");
    await page.getByText("Download " + name).click();
    const download = await pending;
    expect(
      (await readFile(await download.path())).equals(
        await readFile("../experiments/results/" + name),
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Methods", exact: true }).click();
  await expect(page.locator(".methods")).toBeVisible();
});
