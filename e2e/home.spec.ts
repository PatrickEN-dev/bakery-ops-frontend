import { expect, test } from "./fixtures";
import { choose, openEditor, row, showOrdersByBread, type } from "./steps";

test("the home screen shows the night, what needs attention and the last days", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByText("For 8 customers. 8% more than usual for Thursday.")).toBeVisible();
  const steps = page.getByRole("list", { name: "Steps of the night" });
  await expect(steps.getByRole("listitem")).toHaveText([/^Pick the ingredients/, /To do$/, /To do$/]);
  const attention = page.getByRole("region", { name: "Needs attention" }).getByRole("listitem");
  await expect(attention).toHaveCount(1);
  await expect(attention).toContainText("2 boxes of fresh yeast on the way");
  await expect(attention).toContainText("Without it, the stock lasts 6 days and has to last 8.");
  const lastDays = page.getByRole("region", { name: "Last 7 days" });
  await expect(lastDays.getByRole("link")).toHaveCount(3);
  await expect(lastDays.getByRole("heading", { level: 3 })).toHaveText(/^Sales are \d+% below the 7 days before$/);
});

test("an exception leaves the home screen once it is solved", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: /^2 boxes of fresh yeast on the way/ }).click();
  await page.getByRole("button", { name: /^Receive/ }).click();
  await page.getByRole("button", { name: "Confirm arrival" }).click();
  await expect(page.getByText("Purchase received.")).toBeVisible();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Nothing needs attention" })).toBeVisible();
});

test("the home screen follows the night step by step", async ({ page }) => {
  await page.goto("/en");
  const current = page.getByRole("list", { name: "Steps of the night" }).locator("[aria-current=step]");
  const goHome = () => page.getByRole("link", { name: "Home", exact: true }).click();

  await current.getByRole("link", { name: "Start" }).click();
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was baked" })).toBeFocused();
  await goHome();
  await expect(page.getByRole("heading", { name: "6,972 units in production" })).toBeVisible();

  await current.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm production" }).click();
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await goHome();
  await expect(page.getByRole("heading", { name: "6,972 units baked" })).toBeVisible();

  await current.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm and close the night" }).click();
  await expect(page.getByRole("heading", { name: "Night closed, without loss" })).toBeFocused();
  await goHome();
  await expect(page.getByRole("heading", { name: "6,972 units shipped to 8 customers" })).toBeVisible();
  await expect(page.getByRole("link", { name: /more than the recipe/ })).toHaveCount(0);
  await expect(current).toHaveCount(0);
});

test("a night without enough stock leads to the inventory", async ({ page }) => {
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Wheat flour");
  await type(editor.getByLabel("Wheat flour in stock, in kilograms"), "100");
  await editor.getByRole("button", { name: "Save count" }).click();
  await expect(page.getByRole("heading", { name: "Not enough wheat flour", level: 2 })).toBeVisible();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Not enough wheat flour for Wednesday night" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing needs attention" })).toHaveCount(0);
  await page.getByRole("link", { name: "See inventory" }).click();
  await page.getByRole("button", { name: /^Record purchase from/ }).click();
  await expect(page.getByRole("heading", { name: "Not enough wheat flour for Wednesday night" })).toBeFocused();
  await expect(page.getByText("What is missing is on the way.")).toBeVisible();

  await page.getByRole("button", { name: /^See the other/ }).click();
  await openEditor(page, "Sugar");
  await type(page.getByLabel("Sugar in stock, in kilograms"), "20");
  await page.getByRole("button", { name: "Save count" }).click();
  await expect(page.getByRole("button", { name: /^Record purchase from/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Not enough wheat flour for Wednesday night" })).toBeVisible();
});

test("an unusual order is pointed out and opens the customer", async ({ page }) => {
  await page.goto("/en/orders?by=product");
  await choose(page, "By customer");
  const customer = "Café Relógio de Açúcar";
  const editor = await openEditor(page, customer);
  await type(editor.getByRole("textbox").first(), "900");
  await editor.getByRole("button", { name: "Save orders" }).click();
  await expect(page.getByText(`Orders saved: ${customer}.`)).toBeVisible();
  await showOrdersByBread(page);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(`^${customer} ordered \\d+% more than usual`) }).click();
  await expect(page.getByRole("dialog", { name: customer })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row(page, customer)).toBeFocused();
});

test("a figure of the last days opens the same figure in the results", async ({ page }) => {
  await page.goto("/en");
  const losses = page.getByRole("region", { name: "Last 7 days" }).getByRole("link", { name: /^Losses/ });
  const value = (await losses.textContent())?.match(/R\$[\d,]+/)?.[0] ?? "";
  await losses.click();
  await expect(page).toHaveURL(/\/en\/results\?topic=losses&days=7$/);
  await expect(page.getByRole("tab", { name: /^Losses/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: /^Losses/ })).toContainText(value);
});

test("a holiday leaves the home screen once its plan is confirmed", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-09-04T12:00:00-03:00"));
  await page.goto("/en");
  const holiday = page.getByRole("link", { name: /^Monday, September 7, is a holiday/ });
  await holiday.click();
  const editor = page.getByRole("dialog");
  await expect(editor.getByRole("radio", { name: "For Monday" })).toBeChecked();
  await expect(editor.getByText(/^It is a holiday/)).toBeVisible();
  await editor.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Plan saved: Saturday.")).toBeVisible();
  await expect(row(page, "Saturday")).toContainText("from the average");

  await openEditor(page, "Saturday");
  await editor
    .getByRole("button", { name: /^Increase/ })
    .first()
    .click();
  await editor
    .getByRole("button", { name: /^Decrease/ })
    .first()
    .click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(holiday).toHaveCount(0);
});

test("a holiday is announced while there is still time to buy for it", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-22T12:00:00-03:00"));
  await page.goto("/en");
  await page.getByRole("link", { name: /^Friday, December 25, is a holiday/ }).click();
  await expect(page.getByRole("dialog", { name: "Thursday, December 24" })).toBeVisible();
});

test("a holiday explains the orders of its eve and the sales of the days after it", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00-03:00"));
  await page.goto("/en");
  await expect(
    page.getByRole("link", { name: /ordered more or less than usual Friday is a holiday\.$/ }),
  ).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-30T12:00:00-03:00"));
  await page.goto("/en");
  const lastDays = page.getByRole("region", { name: "Last 7 days" });
  await expect(lastDays.getByText(/the 7 days before\. December 25 was a holiday\.$/)).toBeVisible();
  await lastDays.getByRole("link", { name: /^Sales/ }).click();
  await expect(page).toHaveURL(/\/en\/results\?/);
  const period = page.getByText(/the 7 days before\. December 25 was a holiday\.$/).filter({ visible: true });
  await expect(period).toHaveCount(1);
});
