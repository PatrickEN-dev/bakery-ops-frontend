import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const SHEET_LAYOUT_WIDTH = 900;
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < SHEET_LAYOUT_WIDTH;

async function openMenuOnPhone(page: Page) {
  if (isPhone(page)) await page.getByRole("button", { name: "More", exact: true }).press("Enter");
}

async function expandOnPhone(page: Page, row: string) {
  if (isPhone(page)) await page.locator("summary").filter({ hasText: row }).first().press("Enter");
}

async function type(field: Locator, value: string) {
  await field.focus();
  await field.pressSequentially(value);
  await field.press("Enter");
}

test("one bakery day, from a changed order to the loss report, with the keyboard", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByText("Bake on Wednesday, August 12")).toBeVisible();
  await expect(page.getByText("Deliver on Thursday, August 13")).toBeVisible();
  await expandOnPhone(page, "French roll");
  const order = page.getByLabel("French roll, Supermercado Arco do Vale", { exact: true });
  const orderedUnits = Number((await order.inputValue()).replace(",", ""));
  await type(order, String(orderedUnits + 500));
  await expect(page.getByText(/^Wheat flour will be [\d.]+ kg short of the minimum\./)).toBeVisible();

  await page.getByRole("link", { name: "Review purchase" }).first().press("Enter");
  await expect(page).toHaveURL(/\/inventory$/);
  await expect(page.getByRole("heading", { name: "Inventory", level: 1 })).toBeFocused();
  await page.getByRole("button", { name: "Place purchase with Moinho Espiga de Vidro" }).press("Enter");
  await expect(page.getByText("Nothing to buy now.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "On the way" })).toBeFocused();
  await page.getByRole("button", { name: "Receive the purchase from Moinho Espiga de Vidro" }).press("Enter");
  await expect(page.getByRole("cell", { name: "Purchase received" })).toHaveCount(1);

  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Recipes" }).press("Enter");
  const flourPrice = page.getByLabel(/^Price of Wheat flour/).first();
  const margin = page.locator("dl > div").filter({ hasText: "Raw material margin" }).first();
  await expect(margin).toContainText("74.0%");
  await type(flourPrice, "175");
  await expect(flourPrice).toHaveValue("175.00");
  await expect(margin).not.toContainText("74.0%");

  await page.getByRole("link", { name: "Day close" }).press("Enter");
  await page.getByRole("button", { name: "Confirm picking" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Production" })).toBeFocused();
  const produced = page.getByLabel("French roll produced", { exact: true });
  const producedUnits = Number((await produced.inputValue()).replace(",", "")) - 100;
  await type(produced, String(producedUnits));
  await page.getByRole("button", { name: "Confirm production" }).press("Enter");

  await expect(page.getByText("Not enough was produced: French roll (100 units).")).toBeVisible();
  const confirmDispatch = page.getByRole("button", { name: "Confirm dispatch" });
  await expect(confirmDispatch).toBeDisabled();
  await type(
    page.getByLabel("French roll for Supermercado Arco do Vale", { exact: true }),
    String(orderedUnits + 390),
  );
  await confirmDispatch.press("Enter");
  await expect(page.getByRole("heading", { name: "Day closed" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "10 units" })).toBeVisible();

  await page.getByRole("link", { name: "See losses" }).press("Enter");
  await expect(page.getByText("is already closed with a loss of 10 units")).toBeVisible();

  await page.getByRole("link", { name: "Next bake", exact: true }).press("Enter");
  await expect(page.getByText("Picking is confirmed, so these orders are locked.")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);

  await page.reload();
  await expect(page.getByText("Picking is confirmed, so these orders are locked.")).toBeVisible();
  await openMenuOnPhone(page);
  await page.getByRole("button", { name: "Restore initial data" }).press("Enter");
  await page.getByRole("button", { name: "Restore", exact: true }).press("Enter");
  await expect(page.getByText("Change any order.")).toBeVisible();
});

test("a planned day keeps a typed number and goes back to the average", async ({ page }) => {
  await page.goto("/en/week");
  await expandOnPhone(page, "Fri, Aug 14");
  const planned = page.getByLabel("White loaf, Friday, August 14", { exact: true });
  const average = await planned.inputValue();
  await type(planned, "200");
  await expect(planned).toHaveValue("200");
  await page.reload();
  await expandOnPhone(page, "Fri, Aug 14");
  await expect(planned).toHaveValue("200");
  await planned.fill("");
  await planned.press("Enter");
  await expect(planned).toHaveValue(average);

  await type(planned, "210");
  await page.getByRole("button", { name: "Go back to the average: White loaf, Friday, August 14" }).press("Enter");
  await expect(planned).toHaveValue(average);
  await expect(planned).toBeFocused();
});

test("a number field explains what it refuses and keeps the saved value", async ({ page }) => {
  await page.goto("/en");
  await expandOnPhone(page, "French roll");
  const order = page.getByLabel("French roll, Supermercado Arco do Vale", { exact: true });
  const saved = await order.inputValue();
  await type(order, "12.5");
  await expect(page.getByText("Type a whole number up to 99,999.")).toBeVisible();
  await expect(order).toHaveAttribute("aria-invalid", "true");
  await order.press("Escape");
  await expect(order).toHaveValue(saved);
  await expect(order).toHaveAttribute("aria-invalid", "false");
});

test("an erased price is refused instead of becoming zero", async ({ page }) => {
  await page.goto("/en/recipes");
  const flourPrice = page.getByLabel(/^Price of Wheat flour/).first();
  await flourPrice.fill("");
  await flourPrice.press("Tab");
  await expect(page.getByText("Type a price, such as 12.50.")).toBeVisible();
  await page.reload();
  await expect(flourPrice).toHaveValue("87.50");
});

test("a step is not confirmed while a field holds a refused number", async ({ page }) => {
  await page.goto("/en/day-close");
  const flour = page.getByLabel("Wheat flour picked, in kilograms");
  await flour.fill("3x00");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(flour).toBeFocused();
  await expect(page.getByRole("button", { name: "Confirm picking" })).toBeVisible();
});

test("a refused number inside a closed product is shown again", async ({ page }) => {
  test.skip(!isPhone(page), "Products only close on phones");
  await page.goto("/en/day-close");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await page.getByRole("button", { name: "Confirm production" }).click();
  await expandOnPhone(page, "Ciabatta");
  const dispatched = page.getByLabel("Ciabatta for Hotel Farol de Papel", { exact: true });
  await dispatched.fill("3x");
  await expandOnPhone(page, "Ciabatta");
  await expect(dispatched).toBeHidden();
  await page.getByRole("button", { name: "Confirm dispatch" }).click();
  await expect(dispatched).toBeFocused();
  await expect(page.getByText("Type a whole number up to 99,999.")).toBeVisible();
});

test("data that breaks a screen can be thrown away from the error page", async ({
  page,
  consoleProblems,
}) => {
  await page.goto("/en");
  await expect(page.getByText("Change any order.")).toBeVisible();
  await page.evaluate(() => {
    const state = { run: { productionDate: "2026-08-12" } };
    localStorage.setItem("bakery-ops-demo", JSON.stringify({ version: 1, state }));
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "This screen could not be loaded" })).toBeVisible();
  await page.getByRole("main").getByRole("button", { name: "Restore initial data" }).click();
  await expect(page.getByText("Change any order.")).toBeVisible();
  consoleProblems.length = 0;
});

test("unreadable data starts the demonstration again", async ({ page }) => {
  await page.goto("/en");
  await page.evaluate(() => localStorage.setItem("bakery-ops-demo", "{broken"));
  await page.reload();
  await expect(page.getByText("Change any order.")).toBeVisible();
});

test("an unknown address says so and leads back", async ({ page, consoleProblems }) => {
  const response = await page.goto("/pt-BR/nope");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Ir para a próxima fornada" }).click();
  await expect(page.getByRole("heading", { name: "Próxima fornada" })).toBeVisible();
  consoleProblems.length = 0;
});

test("an address in an unknown language leads to a page that helps", async ({ page, consoleProblems }) => {
  const response = await page.goto("/fr/week");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Go to the next bake" })).toBeVisible();
  await page.goto("/pt-br/week");
  await expect(page).toHaveURL(/\/pt-BR\/week$/);
  consoleProblems.length = 0;
});

test("a second number typed after Enter replaces the first", async ({ page }) => {
  await page.goto("/en");
  await expandOnPhone(page, "Ciabatta");
  const order = page.getByLabel("Ciabatta, Hotel Farol de Papel", { exact: true });
  await type(order, "1500");
  await expect(order).toHaveValue("1,500");
  await order.pressSequentially("60");
  await order.press("Enter");
  await expect(order).toHaveValue("60");
});

test("a number still being typed is saved when the screen is left through the history", async ({ page }) => {
  await page.goto("/en/losses");
  await page.getByRole("link", { name: "Next bake", exact: true }).click();
  await expandOnPhone(page, "Ciabatta");
  const order = page.getByLabel("Ciabatta, Hotel Farol de Papel", { exact: true });
  await order.focus();
  await order.pressSequentially("77");
  await page.goBack();
  await expect(page).toHaveURL(/\/losses$/);
  await page.goForward();
  await page.reload();
  await expandOnPhone(page, "Ciabatta");
  await expect(order).toHaveValue("77");
});

test("a double click places one purchase, not two", async ({ page }) => {
  await page.goto("/en");
  for (const product of ["French roll", "Cheese bread"]) {
    await expandOnPhone(page, product);
    await type(page.getByLabel(`${product}, Supermercado Arco do Vale`, { exact: true }), "9000");
  }
  await page.getByRole("link", { name: "Inventory" }).click();
  const place = page.getByRole("button", { name: /^Place purchase with/ });
  const receive = page.getByRole("button", { name: /^Receive the purchase from/ });
  await expect(receive).toHaveCount(1);
  const suppliers = await place.count();
  expect(suppliers).toBeGreaterThan(1);
  await place.first().dblclick();
  await expect(receive).toHaveCount(2);
  await expect(place).toHaveCount(suppliers - 1);
});

test("a change made in one window appears in the other", async ({ page, context }) => {
  await page.goto("/en/losses");
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date("2026-08-12T12:00:00-03:00"));
  await other.goto("/en/day-close");
  await other.getByRole("button", { name: "Confirm picking" }).click();
  await expect(other.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await page.getByRole("link", { name: "Day close" }).click();
  await expect(page.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await other.getByRole("button", { name: "Confirm production" }).click();
  await expect(page.getByRole("button", { name: "Confirm dispatch" })).toBeVisible();
});

test("a failed change is announced and explained", async ({ page }) => {
  await page.goto("/en");
  await expandOnPhone(page, "Ciabatta");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await type(page.getByLabel("Ciabatta, Hotel Farol de Papel", { exact: true }), "61");
  const notifications = page.getByRole("region", { name: "Notifications" });
  await expect(notifications).toContainText("This browser does not allow saving");
  await expect(notifications).toHaveAttribute("aria-live", "polite");
});

test("the language can be changed without losing the screen or the data", async ({ page }) => {
  await page.goto("/en/week");
  await expandOnPhone(page, "Fri, Aug 14");
  await type(page.getByLabel("White loaf, Friday, August 14", { exact: true }), "200");
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt-BR\/week$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expandOnPhone(page, "sex., 14 de ago.");
  await expect(page.getByLabel("Pão de forma, sexta-feira, 14 de agosto", { exact: true })).toHaveValue("200");
});
