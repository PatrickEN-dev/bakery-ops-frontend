import { expect, test } from "./fixtures";
import { expandOnPhone, type } from "./steps";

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
  await expect(page.getByText("Type a price up to 99,999.99, such as 12.50.")).toBeVisible();
  await page.reload();
  await expect(flourPrice).toHaveValue("87.50");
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

test("a click selects the number, so typing replaces it", async ({ page }) => {
  await page.goto("/en");
  await expandOnPhone(page, "Ciabatta");
  const order = page.getByLabel("Ciabatta, Hotel Farol de Papel", { exact: true });
  await order.click();
  await page.keyboard.type("77");
  await order.press("Enter");
  await expect(order).toHaveValue("77");
});

test("typing after Escape replaces the number that came back", async ({ page }) => {
  await page.goto("/en");
  await expandOnPhone(page, "Ciabatta");
  const order = page.getByLabel("Ciabatta, Hotel Farol de Papel", { exact: true });
  await type(order, "7x");
  await order.press("Escape");
  await page.keyboard.type("70");
  await order.press("Enter");
  await expect(order).toHaveValue("70");
});

test("going back to the average clears a refused number and selects the average", async ({ page }) => {
  await page.goto("/en/week");
  await expandOnPhone(page, "Fri, Aug 14");
  const planned = page.getByLabel("White loaf, Friday, August 14", { exact: true });
  const average = await planned.inputValue();
  await type(planned, "210");
  await type(planned, "12.5");
  await expect(planned).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Go back to the average: White loaf, Friday, August 14" }).click();
  await expect(planned).toHaveValue(average);
  await expect(planned).toHaveAttribute("aria-invalid", "false");
  await page.keyboard.type("90");
  await planned.press("Enter");
  await expect(planned).toHaveValue("90");
});

test("prices typed one after the other are kept as typed", async ({ page }) => {
  await page.goto("/en/recipes");
  const flourPrice = page.getByLabel(/^Price of Wheat flour/).first();
  await flourPrice.click();
  for (const price of ["95", "98", "101", "87.5"]) {
    await page.keyboard.type(price, { delay: 20 });
    await page.keyboard.press("Enter");
  }
  await expect(flourPrice).toHaveValue("87.50");
});

test("a corrected number can be confirmed without leaving the field first", async ({ page }) => {
  await page.goto("/en/day-close");
  const flour = page.getByLabel("Wheat flour picked, in kilograms");
  const suggested = await flour.inputValue();
  const confirm = page.getByRole("button", { name: "Confirm picking" });
  await flour.fill("99999");
  await expect(confirm).toBeDisabled();
  await flour.fill(suggested);
  await confirm.click();
  await expect(page.getByRole("button", { name: "Confirm production" })).toBeVisible();
});
