import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep, openEditor, openOrdersByBread, row, type } from "./steps";

async function openNewProduct(page: Page) {
  await page.goto("/en/products");
  await page.getByRole("button", { name: "New product" }).press("Enter");
  return page.getByRole("dialog", { name: "New product" });
}

async function createMeatPie(page: Page) {
  const editor = await openNewProduct(page);
  await editor.getByLabel("Name", { exact: true }).fill("Meat pie");
  await editor.getByLabel("Kind", { exact: true }).selectOption("Savory snack");
  await type(editor.getByLabel("Sale price, R$ per unit", { exact: true }), "4.50");
  await editor.getByRole("button", { name: "Add an ingredient" }).press("Enter");
  await editor.getByRole("button", { name: "New ingredient", exact: true }).press("Enter");
  const ingredient = editor.getByRole("group", { name: "New ingredient" });
  await ingredient.getByLabel("Name", { exact: true }).fill("Ground beef");
  await type(ingredient.getByLabel("Weight of the pack, kg", { exact: true }), "5");
  await type(ingredient.getByLabel("Price of the pack, R$", { exact: true }), "160");
  await type(ingredient.getByLabel("How much goes in, kg", { exact: true }), "2.4");
  await type(editor.getByLabel("Makes, units", { exact: true }), "40");
  await type(editor.getByLabel("Weight of 1 finished unit, g", { exact: true }), "50");
  await expect(editor.getByText("R$2.58 left per unit")).toBeVisible();
  await expect(editor.getByText("The ingredients cost R$1.92 per unit.")).toBeVisible();
  await editor.getByRole("button", { name: "Create product" }).press("Enter");
  await expect(page.getByText("Product created: Meat pie.")).toBeVisible();
}

async function orderMeatPie(page: Page, orders: Locator) {
  await orders.getByRole("button", { name: "Add a customer" }).press("Enter");
  await orders.getByRole("button", { name: "Arco do Vale", exact: true }).press("Enter");
  await orders.getByRole("button", { name: "Save orders" }).press("Enter");
  await expect(page.getByText("Orders saved: Meat pie.")).toBeVisible();
}

test("a recipe shows its new cost while it is typed, and can be undone", async ({ page }) => {
  await page.goto("/en/products");
  await expect(row(page, "Brigadeiro")).toContainText("costs R$0.43");
  const editor = await openEditor(page, "Brigadeiro");
  await type(editor.getByLabel("Makes, units", { exact: true }), "50");
  await expect(editor.getByText("The ingredients cost R$0.86 per unit.")).toBeVisible();
  await expect(editor.getByText("was R$0.43")).toBeVisible();
  await editor.getByRole("button", { name: "Save recipe" }).press("Enter");
  await expect(page.getByText("Recipe saved: Brigadeiro.")).toBeVisible();
  await expect(row(page, "Brigadeiro")).toContainText("costs R$0.86");
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row(page, "Brigadeiro")).toContainText("costs R$0.43");
});

test("an ingredient leaves a recipe, comes back, and another one joins", async ({ page }) => {
  await page.goto("/en/products");
  const editor = await openEditor(page, "Brigadeiro");
  await editor.getByRole("button", { name: "Take Margarine out of the recipe" }).press("Enter");
  await expect(editor.getByText("Margarine taken out")).toBeVisible();
  await expect(editor.getByText(/^was R\$/)).toBeVisible();
  await editor.getByRole("button", { name: "Undo, bring back Margarine" }).press("Enter");
  await expect(editor.getByLabel("Margarine, in kilograms", { exact: true })).toHaveValue("0.12");
  await expect(editor.getByText(/^was R\$/)).toBeHidden();
  await editor.getByRole("button", { name: "Add an ingredient" }).press("Enter");
  await editor.getByRole("button", { name: "Salt", exact: true }).press("Enter");
  const salt = editor.getByLabel("Salt, in kilograms", { exact: true });
  await expect(salt).toBeFocused();
  await editor.getByRole("button", { name: "Save recipe" }).press("Enter");
  await expect(editor.getByText("Say the amount of Salt.")).toBeVisible();
  await expect(salt).toBeFocused();
  await type(salt, "0.005");
  await editor.getByRole("button", { name: "Save recipe" }).press("Enter");
  await expect(page.getByText("Recipe saved: Brigadeiro.")).toBeVisible();
});

test("a new product with a new ingredient can be ordered, and the ingredient has to be bought", async ({ page }) => {
  await createMeatPie(page);
  await expect(
    page
      .getByRole("list", { name: /^Products/ })
      .getByRole("button")
      .first(),
  ).toContainText("Meat pie");
  await page.getByRole("link", { name: "Put it in an order" }).click();
  await orderMeatPie(page, page.getByRole("dialog", { name: "Meat pie" }));
  await page.goto("/en/inventory");
  const purchases = page.getByRole("region", { name: "Buy" });
  await expect(purchases).toContainText("Ground beef");
  await expect(purchases).toContainText("R$160.00");
});

test("a new product says what is still missing, one thing at a time", async ({ page }) => {
  const editor = await openNewProduct(page);
  const create = editor.getByRole("button", { name: "Create product" });
  const name = editor.getByLabel("Name", { exact: true });
  await create.press("Enter");
  await expect(editor.getByText("Give it a name.")).toBeVisible();
  await expect(name).toBeFocused();
  await name.fill("french  ROLL");
  await create.press("Enter");
  await expect(editor.getByText("There is already a product with this name.")).toBeVisible();
  await name.fill("Rye loaf");
  await create.press("Enter");
  await expect(editor.getByText("Add at least one ingredient.")).toBeVisible();
  await expect(editor.getByRole("button", { name: "Add an ingredient" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Save the changes?" })).toBeVisible();
});

test("a product nobody ordered can be deleted and brought back, and one in an order cannot", async ({ page }) => {
  await createMeatPie(page);
  await openEditor(page, "Meat pie");
  await page.getByRole("button", { name: "Delete product" }).press("Enter");
  await expect(page.getByText("Product deleted: Meat pie.")).toBeVisible();
  await expect(row(page, "Meat pie")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row(page, "Meat pie")).toBeVisible();

  await openOrdersByBread(page);
  await orderMeatPie(page, await openEditor(page, "Meat pie"));
  await page.goto("/en/products");
  const editor = await openEditor(page, "Meat pie");
  await expect(editor.getByText(/^This product is already in the orders/)).toBeVisible();
  await expect(editor.getByRole("button", { name: "Delete product" })).toHaveCount(0);
});

test("a night that was already picked keeps the recipe it was picked with", async ({ page }) => {
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await page.goto("/en/products");
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Wheat flour, in kilograms", { exact: true }), "60");
  await expect(editor.getByText("Wednesday night was already picked with the previous recipe.")).toBeVisible();
});
