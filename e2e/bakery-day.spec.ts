import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function expandOnPhone(page: Page, row: string) {
  const isPhone = (page.viewportSize()?.width ?? 0) < 900;
  if (isPhone) await page.locator("summary").filter({ hasText: row }).first().press("Enter");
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
  await page.getByRole("button", { name: "Place purchase with Moinho Espiga de Vidro" }).press("Enter");
  await expect(page.getByText("Nothing to buy now.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "On the way" })).toBeFocused();
  await page.getByRole("button", { name: "Receive the purchase from Moinho Espiga de Vidro" }).press("Enter");
  await expect(page.getByRole("cell", { name: "Purchase received" })).toHaveCount(1);

  await page.getByRole("link", { name: "Recipes" }).press("Enter");
  const flourPrice = page.getByLabel(/^Price of Wheat flour/);
  const margin = page.locator("dl > div").last();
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
  await expect(page.getByText("Production lost 10 units")).toBeVisible();

  await page.getByRole("link", { name: "See losses" }).press("Enter");
  await expect(page.getByText("is already closed with 10 units lost")).toBeVisible();

  await page.getByRole("link", { name: "Next bake", exact: true }).press("Enter");
  await expect(page.getByText("Picking is confirmed, so these orders are locked.")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);

  await page.reload();
  await expect(page.getByText("Picking is confirmed, so these orders are locked.")).toBeVisible();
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
});

test("a number field explains what it refuses and keeps the saved value", async ({ page }) => {
  await page.goto("/en");
  await expandOnPhone(page, "French roll");
  const order = page.getByLabel("French roll, Supermercado Arco do Vale", { exact: true });
  const saved = await order.inputValue();
  await type(order, "12.5");
  await expect(page.getByText("That is not a valid number. The previous value was kept.")).toBeVisible();
  await expect(order).toHaveValue(saved);
  await order.pressSequentially("99");
  await order.press("Escape");
  await expect(order).toHaveValue(saved);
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
