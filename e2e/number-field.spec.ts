import { expect, test } from "./fixtures";
import { openEditor, openOrdersByProduct, type } from "./steps";

test("a number field explains what it refuses and keeps the saved value", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  const order = editor.getByLabel("Arco do Vale, French roll", { exact: true });
  const saved = await order.inputValue();
  await type(order, "12.5");
  await expect(page.getByText("Type a whole number up to 99,999.")).toBeVisible();
  await expect(order).toHaveAttribute("aria-invalid", "true");
  await editor.getByLabel("Lua de Quintal, French roll", { exact: true }).focus();
  await expect(page.getByText("Type a whole number up to 99,999.")).toBeInViewport();
  await editor.getByRole("button", { name: "Save orders" }).click();
  await expect(order).toBeFocused();
  await order.press("Escape");
  await expect(order).toHaveValue(saved);
  await expect(order).toHaveAttribute("aria-invalid", "false");
  await expect(editor).toBeVisible();
});

test("the reason of a refused count is never behind the bar that confirms the step", async ({ page }) => {
  await page.goto("/en/production");
  const fields = page.getByRole("main").getByRole("textbox");
  const barTop = async () => (await page.getByRole("button", { name: "Confirm picking" }).boundingBox())?.y ?? 0;
  for (const field of await fields.all()) {
    await type(field, "x");
    const reason = await page.getByRole("alert").filter({ hasText: "Type" }).boundingBox();
    expect(reason && reason.y + reason.height).toBeLessThanOrEqual(await barTop());
    await field.press("Escape");
  }
});

test("an erased price is refused instead of becoming zero", async ({ page }) => {
  await page.goto("/en/products");
  const editor = await openEditor(page, "French roll");
  const salePrice = editor.getByLabel("Sale price, R$ per unit", { exact: true });
  await salePrice.fill("");
  await editor.getByRole("button", { name: "Save recipe" }).click();
  await expect(salePrice).toBeFocused();
  await expect(page.getByText("Type a price from 0.01 to 99,999.99.")).toBeVisible();
});

test("a refused number never counts, not even its first digits", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Arco do Vale, French roll", { exact: true }), "3.500");
  await expect(editor.getByText("3,900")).toBeVisible();
});

test("a second number typed after Enter replaces the first", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await type(order, "1500");
  await expect(order).toHaveValue("1,500");
  await order.pressSequentially("60");
  await order.press("Enter");
  await expect(order).toHaveValue("60");
});

test("a click selects the number, so typing replaces it", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await order.click();
  await page.keyboard.type("77");
  await order.press("Enter");
  await expect(order).toHaveValue("77");
  await order.click();
  await page.keyboard.type("88");
  await order.press("Enter");
  await expect(order).toHaveValue("88");
});

test("a click after going back to the average replaces the number, and a second click places the cursor", async ({
  page,
}) => {
  await page.goto("/en/production/next-nights");
  const editor = await openEditor(page, "Saturday");
  const planned = editor.getByLabel("White loaf for Sunday", { exact: true });
  await type(planned, "100");
  await editor.getByRole("button", { name: /^Go back to the average of White loaf/ }).click();
  await planned.click();
  await page.keyboard.type("90");
  await planned.press("Enter");
  await expect(planned).toHaveValue("90");
  await planned.click();
  await planned.click();
  const selectedCharacters = await planned.evaluate((input) =>
    input instanceof HTMLInputElement ? (input.selectionEnd ?? 0) - (input.selectionStart ?? 0) : null,
  );
  expect(selectedCharacters).toBe(0);
});

test("typing after Escape replaces the number that came back", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await type(order, "7x");
  await order.press("Escape");
  await page.keyboard.type("70");
  await order.press("Enter");
  await expect(order).toHaveValue("70");
});

test("the buttons beside a number change it by one tray", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await type(order, "15");
  await editor.getByRole("button", { name: "Increase 10, Farol de Papel, Ciabatta" }).click({ clickCount: 3 });
  await expect(order).toHaveValue("45");
  await editor.getByRole("button", { name: "Decrease 10, Farol de Papel, Ciabatta" }).click({ clickCount: 6 });
  await expect(order).toHaveValue("0");
});

test("going back to the average clears a refused number", async ({ page }) => {
  await page.goto("/en/production/next-nights");
  const editor = await openEditor(page, "Saturday");
  const planned = editor.getByLabel("White loaf for Sunday", { exact: true });
  const average = await planned.inputValue();
  await type(planned, "200");
  await type(planned, "12.5");
  await expect(planned).toHaveAttribute("aria-invalid", "true");
  await editor.getByRole("button", { name: /^Go back to the average of White loaf/ }).click();
  await expect(planned).toBeFocused();
  await expect(planned).toHaveValue(average);
  await expect(planned).toHaveAttribute("aria-invalid", "false");
});

test("prices typed one after the other are kept as typed", async ({ page }) => {
  await page.goto("/en/products");
  const editor = await openEditor(page, "French roll");
  const salePrice = editor.getByLabel("Sale price, R$ per unit", { exact: true });
  await salePrice.click();
  for (const price of ["95", "98", "101", "87.5"]) {
    await page.keyboard.type(price, { delay: 20 });
    await page.keyboard.press("Enter");
  }
  await expect(salePrice).toHaveValue("87.50");
});
