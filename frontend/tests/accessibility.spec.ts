import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("keyboard operation and automated accessibility checks", async ({
  page,
}) => {
  await page.goto("/");
  const cell = page.getByRole("button", { name: /Room 101 P2/ });
  await cell.focus();
  await page.keyboard.press("Enter");
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  for (const name of [
    "Overview",
    "Compare plans",
    "Scenario studio",
    "Evidence",
    "Methods",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    if (name === "Compare plans") await page.locator(".pair").waitFor();
    const result = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        result.violations.map((v) => [
          name,
          v.id,
          v.nodes[0]?.target,
          v.nodes[0]?.failureSummary,
        ]),
      )
      .toEqual([]);
  }
});
