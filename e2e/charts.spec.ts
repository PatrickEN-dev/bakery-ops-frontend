import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

test("every topic of the charts is accessible and fits the window", async ({ page }) => {
  await page.goto("/pt-BR/charts");
  for (const topic of [/^O que sobra/, /^Perdas/, /^Vendas/]) {
    await page.getByRole("tab", { name: topic }).click();
    for (const summary of await page.locator("main summary:visible").all()) await summary.click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, topic.source).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${topic.source}, ${id}: ${nodes[0]?.html}`)).toEqual([]);
  }
});

test("the period changes the figures, the charts and their tables together", async ({ page }) => {
  await page.goto("/en/charts");
  const sales = page.getByRole("tab", { name: /^Sales/ });
  const monthOfSales = await sales.textContent();
  await page.getByRole("radio", { name: "7 days" }).check({ force: true });
  await expect(page.getByText("August 5 to August 11")).toBeVisible();
  expect(await sales.textContent()).not.toBe(monthOfSales);
  const daily = page.getByRole("region", { name: /^Sales are/ });
  await daily.getByText("See as a table").click();
  await expect(daily.getByRole("row")).toHaveCount(8);
});

test("the days of a chart can be read with the keyboard", async ({ page }) => {
  await page.goto("/en/charts?topic=losses");
  const day = page.getByRole("slider", { name: "Day" });
  await day.focus();
  await expect(day).toHaveAttribute("aria-valuetext", /^Saturday, August 1: Left in the bakery R\$/);
  await day.press("ArrowRight");
  await expect(day).toHaveAttribute("aria-valuetext", /^Sunday, August 2: /);
  await expect(page.getByText("Sun, Aug 2").first()).toBeVisible();
});
