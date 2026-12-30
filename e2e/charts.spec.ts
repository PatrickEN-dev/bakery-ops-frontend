import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

test("every topic of the charts is accessible and fits the window", async ({ page }) => {
  await page.goto("/pt-BR/charts");
  for (const topic of [/^O que sobra/, /^Perdas/, /^Vendas/]) {
    await page.getByRole("tab", { name: topic }).click();
    const tables = page.getByRole("tabpanel", { name: topic }).getByText("Ver em tabela");
    await expect(tables.first()).toBeVisible();
    for (const showTable of await tables.all()) await showTable.click();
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
  await expect(page.getByText(/^August 5 – 11$/)).toBeVisible();
  expect(await sales.textContent()).not.toBe(monthOfSales);
  const daily = page.getByRole("region", { name: /^Sales are/ });
  await daily.getByText("See as a table").click();
  await expect(daily.getByRole("row")).toHaveCount(8);
});

test("the breads and the customers are ranked in every period", async ({ page }) => {
  await page.goto("/en/charts");
  for (const days of ["7 days", "14 days", "28 days"]) {
    await page.getByRole("radio", { name: days }).check({ force: true });
    for (const name of [/^French roll leads, with \d+% of sales$/, /^Arco do Vale buys \d+% of what we sell$/]) {
      const bars = page.getByRole("region", { name }).getByRole("listitem");
      await expect(bars).toHaveCount(8);
      const cents = (await bars.locator("b").allTextContents()).map((text) => Number(text.replaceAll(/\D/g, "")));
      expect(cents, `${days}, ${name.source}`).toEqual(cents.toSorted((a, b) => b - a));
    }
  }
});

test("the losses are compared with the period before, and the day that explains the change is named", async ({
  page,
}) => {
  await page.goto("/en/charts?topic=losses");
  const answers = [
    {
      days: "28 days",
      title: "Losses are 6% above the 28 days before, largely because of August 1",
      note: "Had August 1 been an ordinary day, losses would have hardly changed.",
    },
    {
      days: "14 days",
      title: "Losses are 22% above the 14 days before, largely because of August 1",
      note: "Had August 1 been an ordinary day, losses would have risen 8%.",
    },
    {
      days: "7 days",
      title: "Losses are 18% below the 7 days before, which had the heavy loss of August 1",
      note: "Had August 1 been an ordinary day, losses would have risen 4%.",
    },
  ];
  for (const { days, title, note } of answers) {
    await page.getByRole("radio", { name: days }).check({ force: true });
    await expect(page.getByRole("region", { name: title, exact: true }).getByText(note)).toBeVisible();
  }
});

test("opening a table does not stretch the chart above it or the one beside it", async ({ page }) => {
  await page.goto("/en/charts");
  const daily = page.getByRole("region", { name: /^Sales are/ });
  const breads = page.getByRole("region", { name: /^French roll leads/ });
  const plot = daily.getByRole("slider", { name: "Day" });
  const heightOf = async (part: Locator) => Math.round((await part.boundingBox())?.height ?? 0);
  const before = { plot: await heightOf(plot), breads: await heightOf(breads.locator("> div")) };
  await daily.getByText("See as a table").click();
  await expect(daily.getByRole("row")).toHaveCount(29);
  expect({ plot: await heightOf(plot), breads: await heightOf(breads.locator("> div")) }).toEqual(before);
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

test("the topic is part of the address, so reloading and going back keep it", async ({ page }) => {
  await page.goto("/en/charts");
  await page.getByRole("tab", { name: /^What is left/ }).click();
  await expect(page).toHaveURL(/\?topic=earnings$/);
  await page.getByRole("tab", { name: /^Losses/ }).click();
  await page.reload();
  await expect(page.getByRole("tab", { name: /^Losses/ })).toHaveAttribute("aria-selected", "true");
  await page.goBack();
  await expect(page.getByRole("tab", { name: /^What is left/ })).toHaveAttribute("aria-selected", "true");
});

test("the breads of the chosen day open beside the chart and add up to its loss", async ({ page }) => {
  await page.goto("/en/charts?topic=losses");
  const open = page.getByRole("button", { name: "See the breads of this day" });
  const day = page.getByRole("slider", { name: "Day" });
  await day.press("ArrowRight");
  await open.press("Enter");
  const panel = page.getByRole("dialog", { name: "Sunday, August 2" });
  await expect(panel.getByRole("listitem")).toHaveCount(8);
  const cents = (await panel.getByText(/^R\$[\d,]+\.\d\d$/).allTextContents()).map((text) =>
    Number(text.replaceAll(/\D/g, "")),
  );
  const [total = 0, ...breads] = cents;
  expect(Math.abs(total - breads.reduce((sum, value) => sum + value, 0))).toBeLessThanOrEqual(breads.length);
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\?topic=losses$/);
  await expect(open).toBeFocused();
});
