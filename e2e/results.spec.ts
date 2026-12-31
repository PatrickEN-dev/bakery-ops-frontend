import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";
import { choose, confirmStep, isPhone, openMenuOnPhone, type } from "./steps";

const NARROWEST_PHONE = 320;

test("every topic of the results is accessible and fits the window", async ({ page }) => {
  const window = page.viewportSize() ?? { width: 0, height: 0 };
  await page.goto("/pt-BR/results");
  for (const topic of [/^Margem/, /^Perdas/, /^Vendas/]) {
    await page.getByRole("tab", { name: topic }).click();
    const tables = page.getByRole("tabpanel", { name: topic }).getByText("Ver em tabela");
    await expect(tables.first()).toBeVisible();
    for (const showTable of await tables.all()) await showTable.click();
    for (const width of [NARROWEST_PHONE, window.width]) {
      await page.setViewportSize({ ...window, width });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${topic.source} at ${width}`).toBeLessThanOrEqual(0);
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${topic.source}, ${id}: ${nodes[0]?.html}`)).toEqual([]);
  }
});

test("the period changes the figures, the charts and their tables together", async ({ page }) => {
  await page.goto("/en/results");
  const sales = page.getByRole("tab", { name: /^Sales/ });
  const daily = page.getByRole("region", { name: /^Sales are/ });
  await expect(page.getByText(/^August 5 – 11, compared with the 7 days before$/)).toBeVisible();
  const weekOfSales = await sales.textContent();
  await choose(page, "28 days");
  await expect(page.getByText(/^July 15 – August 11, compared with the 28 days before$/)).toBeVisible();
  expect(await sales.textContent()).not.toBe(weekOfSales);
  await choose(page, "7 days");
  await expect(sales).toHaveText(weekOfSales ?? "");
  await daily.getByText("See as a table").click();
  await expect(daily.getByRole("row")).toHaveCount(8);
});

test("the products and the customers are ranked in every period, with the special orders as one customer", async ({
  page,
}) => {
  await page.goto("/en/results");
  for (const days of ["7 days", "28 days"]) {
    await choose(page, days);
    for (const { name, item, count } of [
      { name: /^French roll leads, with \d+% of sales$/, item: "Mozzarella pizza", count: 11 },
      { name: /^Arco do Vale buys \d+% of what we sell$/, item: "Special orders", count: 9 },
    ]) {
      const bars = page.getByRole("region", { name }).getByRole("listitem");
      await expect(bars).toHaveCount(count);
      await expect(bars.filter({ hasText: item })).toHaveCount(1);
      const cents = (await bars.locator("b").allTextContents()).map((text) => Number(text.replaceAll(/\D/g, "")));
      expect(cents, `${days}, ${name.source}`).toEqual(cents.toSorted((a, b) => b - a));
    }
  }
});

test("the losses are compared with the period before, and the day that explains the change is named", async ({
  page,
}) => {
  await page.goto("/en/results?topic=losses");
  const answers = [
    {
      days: "28 days",
      title: "Losses are 8% above the 28 days before, largely because of August 1",
      note: "The worst day was August 1.",
    },
    {
      days: "7 days",
      title: "Losses are 22% below the 7 days before, which had the heavy loss of August 1",
      note: "The worst day was August 8.",
    },
  ];
  for (const { days, title, note } of answers) {
    await choose(page, days);
    await expect(page.getByRole("region", { name: title, exact: true }).getByText(note)).toBeVisible();
  }
});

test("the losses open with the path of the ingredients, and every step of it adds up", async ({ page }) => {
  await page.goto("/en/results?topic=losses");
  const path = page.getByRole("region", { name: /^Of every R\$100 in ingredients, R\$\d\d was sold$/ });
  const steps = path.getByRole("list", { name: "Path of the period" }).getByRole("listitem");
  for (const days of ["7 days", "28 days"]) {
    await choose(page, days);
    await expect(steps).toHaveText([
      /^Produced/,
      /^Left in the bakery/,
      /^Delivered/,
      /^Not sold by customers/,
      /^SoldR\$/,
    ]);
    const reais = (await steps.locator("b").allTextContents()).map((text) => Number(text.replaceAll(/\D/g, "")));
    const [produced = 0, inTheBakery = 0, delivered = 0, withCustomers = 0, sold = 0] = reais;
    expect([produced - inTheBakery, delivered - withCustomers], days).toEqual([delivered, sold]);
  }
});

test("the customers that lose the most money come first, and the table also has their rate", async ({ page }) => {
  await page.goto("/en/results?topic=losses");
  const customers = page.getByRole("region", { name: /^Arco do Vale has \d+% of what customers do not sell$/ });
  const bars = customers.getByRole("listitem");
  await expect(bars).toHaveCount(8);
  await expect(bars.filter({ hasText: "Special orders" })).toHaveCount(0);
  const reais = (await bars.locator("b").allTextContents()).map((text) => Number(text.replaceAll(/\D/g, "")));
  expect(reais).toEqual(reais.toSorted((a, b) => b - a));
  await customers.getByText("See as a table").click();
  await expect(customers.getByRole("row").nth(1)).toHaveText(/^Arco do ValeR\$[\d.]+\d\.\d%$/);
});

test("the margin says how much money and which part of the sales is left", async ({ page }) => {
  await page.goto("/en/results?topic=margin");
  await expect(page.getByRole("region", { name: /^Wheat flour is \d+% of the R\$[\d,]+ spent on/ })).toBeVisible();
  const breads = page.getByRole("region", { name: /^French roll brings in/ });
  await breads.getByText("See as a table").click();
  await expect(breads.getByRole("columnheader", { name: "Margin, %" })).toBeVisible();
  await expect(breads.getByRole("row", { name: /^French roll/ })).toHaveText(/R\$[\d,]+\d\d%$/);
});

test("opening a table does not stretch the chart above it or the one beside it", async ({ page }) => {
  await page.goto("/en/results?topic=sales&days=28");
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
  await page.goto("/en/results?topic=losses&days=28");
  const day = page.getByRole("slider", { name: "Day" });
  await day.focus();
  await expect(day).toHaveAttribute("aria-valuetext", /^Saturday, August 1: Left in the bakery R\$/);
  await day.press("ArrowRight");
  await expect(day).toHaveAttribute("aria-valuetext", /^Sunday, August 2: /);
  await expect(page.getByText("Sun, Aug 2").first()).toBeVisible();
});

test("the topic and the period are part of the address, so reloading and going back keep them", async ({ page }) => {
  await page.goto("/en/results?topic=sales&days=7");
  await expect(page.getByRole("radio", { name: "7 days" })).toBeChecked();
  await choose(page, "28 days");
  await expect(page).toHaveURL(/\?topic=sales&days=28$/);
  await page.getByRole("tab", { name: /^Margin/ }).click();
  await expect(page).toHaveURL(/\?topic=margin&days=28$/);
  await page.getByRole("tab", { name: /^Losses/ }).click();
  await page.reload();
  await expect(page.getByRole("tab", { name: /^Losses/ })).toHaveAttribute("aria-selected", "true");
  await page.goBack();
  await expect(page.getByRole("tab", { name: /^Margin/ })).toHaveAttribute("aria-selected", "true");
});

test("the products of the chosen day open beside the chart and add up to its loss", async ({ page }) => {
  await page.goto("/en/results?topic=losses&days=28");
  const open = page.getByRole("button", { name: "See the products of this day" });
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
  await expect(page).toHaveURL(/\?topic=losses&days=28$/);
  await expect(open).toBeFocused();
});

test("the open day stays marked in the chart after a reload and gives the focus back", async ({ page }) => {
  await page.goto("/en/results?topic=losses&days=7&item=2026-08-06");
  const panel = page.getByRole("dialog", { name: "Thursday, August 6" });
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Day" })).toHaveAttribute("aria-valuetext", /^Thursday, August 6: /);
  await expect(page.getByRole("button", { name: "See the products of this day" })).toBeFocused();
});

test("a closed night stays in the results: its yield, its complete orders and the stops of its oven", async ({
  page,
}) => {
  await page.goto("/en/production");
  const flour = page.getByLabel("Wheat flour picked, in kilograms");
  await type(flour, (Number(await flour.inputValue()) + 38).toFixed(2));
  await confirmStep(page, "Confirm picking");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm picking" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();

  await page.goto("/en/production/oven");
  await page.getByRole("button", { name: "Something stopped" }).click();
  await page.getByRole("radio", { name: "Both ovens" }).check({ force: true });
  await page.getByRole("radio", { name: "Power cut" }).check({ force: true });
  await page.getByRole("button", { name: "Mark as stopped" }).click();
  await page.getByRole("button", { name: /^It is back/ }).click();
  await type(page.getByLabel("For how many minutes?"), "550");
  await page.getByRole("dialog").getByRole("button", { name: "It is back" }).click();
  await expect(page.getByText("Stop saved.")).toBeVisible();

  await page.goto("/en/production");
  await confirmStep(page, "Confirm production");
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await page.getByRole("button", { name: /^Change Arco do Vale/ }).click();
  await type(page.getByLabel("French roll for Arco do Vale", { exact: true }), "2000");
  await page.getByRole("button", { name: "Use these numbers" }).click();
  await confirmStep(page, "Confirm and close the night");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm and close the night" }).click();
  await expect(page.getByRole("heading", { name: /^\d+ breads fewer than ordered$/ })).toBeFocused();

  await page.clock.setFixedTime(new Date("2026-08-13T12:00:00-03:00"));
  await page.goto("/en/results?topic=losses");
  await expect(page.getByText(/^August 6 – 12, compared/)).toBeVisible();
  const above = page.getByRole("button", { name: /^See Above the recipes R\$[\d,]+ on \d+ nights?$/ });
  await above.press("Enter");
  const panel = page.getByRole("dialog", { name: "Above the recipes" });
  const night = panel.getByRole("listitem").filter({ hasText: "Wednesday night, August 12" });
  await expect(night).toHaveText(/38\skg of wheat flour, \d\d\.\d% yieldR\$133\.00$/);
  await expect(panel.getByRole("listitem").filter({ hasText: /^Wheat flour/ })).toHaveCount(1);
  await page.reload();
  await expect(night).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(above).toBeFocused();

  await page.getByRole("tab", { name: /^Production/ }).click();
  const stops = page.getByRole("region", { name: "What stopped the oven the most: power cut" });
  await stops.getByText("See as a table").click();
  await expect(stops.getByRole("row", { name: /^Power cut/ })).toHaveText(/^Power cut\d+\sh/);

  const orders = page.getByRole("region", { name: /^\d\d% of the orders left complete$/ });
  await expect(orders.getByRole("listitem").filter({ hasText: /^4:30\sAM route/ })).toBeVisible();
  await expect(orders.getByRole("listitem").filter({ hasText: /^5:50\sAM route/ })).toHaveText(/route\d\d%\d\sof\s\d$/);
  await orders.getByText("See as a table").click();
  await expect(orders.getByRole("row", { name: /^5:50\sAM route/ })).toHaveText(/route\d+\sof\s\d+%\d\sof\s\d1$/);
});

test("the losses say how many units were made and sold, and the margin how many kilos were used", async ({ page }) => {
  await page.goto("/en/results?topic=losses");
  const steps = page.getByRole("list", { name: "Path of the period" }).getByRole("listitem");
  const unitsIn = async (index: number) =>
    Number(
      (
        await steps
          .nth(index)
          .getByText(/^[\d,]+ units$/)
          .textContent()
      )?.replaceAll(/\D/g, ""),
    );
  await expect(steps.nth(1)).toHaveText(/[\d,]+ units\d\.\d% of what was made$/);
  const [made = 0, stayed = 0, delivered = 0, unsold = 0, sold = 0] = await Promise.all([0, 1, 2, 3, 4].map(unitsIn));
  expect([made - stayed, delivered - unsold]).toEqual([delivered, sold]);
  const products = page.getByRole("region", { name: /^\d+% of what we lose is French roll$/ });
  await products.getByText("See as a table").click();
  await expect(products.getByRole("columnheader", { name: "Lost, %" })).toBeVisible();
  await expect(products.getByRole("row", { name: /^French roll/ })).toHaveText(
    /^French roll\d\d,\d{3}\d\d,\d{3}.*\d\.\d%$/,
  );

  await page.getByRole("tab", { name: /^Margin/ }).click();
  const ingredients = page.getByRole("region", { name: /^Wheat flour is/ });
  await ingredients.getByText("See as a table").click();
  await expect(ingredients.getByRole("columnheader", { name: "Used, kg" })).toBeVisible();
  await expect(ingredients.getByRole("row", { name: /^Wheat flour/ })).toHaveText(/^Wheat flour1,\d{3}R\$/);
});

test("the link to download the data leads to the download, not to the import", async ({ page }) => {
  await page.goto("/en/results");
  await page.getByRole("link", { name: "Download the data as a spreadsheet" }).press("Enter");
  const download = page.getByRole("region", { name: "Download the data" });
  await expect(download.getByRole("heading")).toBeFocused();
  await expect(download.getByRole("button", { name: "Download everything" })).toBeInViewport();
});

test("another language keeps the topic and the period", async ({ page }) => {
  await page.goto("/en/results?topic=losses&days=7");
  await expect(page.getByRole("tab", { name: /^Losses/ })).toBeVisible();
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt-BR\/results\?topic=losses&days=7$/);
  await expect(page.getByRole("tab", { name: /^Perdas/ })).toHaveAttribute("aria-selected", "true");
});

test("the losses of a day stay open while text is selected and close with a click outside", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the screen on phones");
  await page.goto("/en/results?topic=losses&item=2026-08-06");
  const panel = page.getByRole("dialog", { name: "Thursday, August 6" });
  const name = await panel.getByRole("listitem").first().boundingBox();
  const { x, y } = name ?? { x: 0, y: 0 };
  await page.mouse.move(x + 40, y + 5);
  await page.mouse.down();
  await page.mouse.move(x - 200, y + 5, { steps: 5 });
  await page.mouse.up();
  await expect(panel).toBeVisible();
  await page.mouse.click(x - 200, y + 5);
  await expect(panel).toHaveCount(0);
});

test("the period control stays in place when only one of the periods names a holiday", async ({ page }) => {
  test.skip(isPhone(page), "the control has its own row on phones");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date("2026-12-30T12:00:00-03:00"));
  await page.goto("/en/results");
  const control = page.getByRole("group", { name: "Period" });
  const place = await control.boundingBox();
  await choose(page, "28 days");
  expect(await control.boundingBox()).toEqual(place);
});
