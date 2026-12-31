import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep, openEditor, openMenuOnPhone, openOrdersByProduct, row, type } from "./steps";

const firstProduct = (page: Page) =>
  page
    .getByRole("list", { name: /^Products/ })
    .getByRole("button")
    .first();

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

async function bookMeatPies(page: Page) {
  const editor = page.getByRole("dialog", { name: "New special order" });
  await editor.getByLabel("Customer", { exact: true }).fill("Vento Sul Club");
  await editor.getByLabel("Delivery", { exact: true }).fill("2026-08-18");
  await editor.getByRole("button", { name: "Add a product" }).press("Enter");
  await editor.getByRole("button", { name: "Meat pie" }).press("Enter");
  await expect(editor.getByText(/^Not enough ground beef: 1 sack of 5\skg\./)).toBeVisible();
  await editor.getByRole("button", { name: "Save special order" }).press("Enter");
  await expect(page.getByText("Special order saved: Vento Sul Club.")).toBeVisible();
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
  await expect(salt).toBeFocused();
  await expect(salt).toHaveAttribute("aria-invalid", "true");
  await expect(salt).toHaveAccessibleDescription("Say the amount of Salt.");
  await type(salt, "0.005");
  await editor.getByRole("button", { name: "Save recipe" }).press("Enter");
  await expect(page.getByText("Recipe saved: Brigadeiro.")).toBeVisible();
});

test("a new product with a new ingredient joins a special order, and the ingredient has to be bought", async ({
  page,
}) => {
  await createMeatPie(page);
  await expect(firstProduct(page)).toContainText("Meat pie");
  await page.getByRole("link", { name: "Put it in a special order" }).click();
  await bookMeatPies(page);
  await page.goto("/en/inventory");
  const purchase = page.getByRole("region", { name: /^Buy .*Moinho Espiga de Vidro$/ });
  await expect(purchase).toContainText("Ground beef");
  await expect(purchase).toContainText("1 sack of 5 kg, for Vento Sul Club");
});

test("a new product says what is still missing, one thing at a time", async ({ page }) => {
  const editor = await openNewProduct(page);
  const create = editor.getByRole("button", { name: "Create product" });
  const name = editor.getByLabel("Name", { exact: true });
  await create.press("Enter");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("Give it a name.");
  await name.fill("french  ROLL");
  await create.press("Enter");
  await expect(name).toHaveAccessibleDescription("There is already a product with this name.");
  await name.fill("Rye loaf");
  await expect(name).toHaveAttribute("aria-invalid", "false");
  await expect(editor.getByText("Add at least one ingredient.")).toHaveCount(0);
  await create.press("Enter");
  await expect(editor.getByText("Add at least one ingredient.")).toBeVisible();
  await expect(editor.getByRole("button", { name: "Add an ingredient" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Save the changes?" })).toBeVisible();
});

test("the button that opens the ingredients stays in sight on a short phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const editor = await openNewProduct(page);
  const add = editor.getByRole("button", { name: "Add an ingredient" });
  await add.press("Enter");
  await expect(editor.getByRole("list", { name: "Add an ingredient" })).toBeInViewport();
  await expect(add).toBeInViewport({ ratio: 1 });
});

test("the list starts with the lowest margin again after a price changes in the inventory", async ({ page }) => {
  await page.goto("/en/products");
  await expect(firstProduct(page)).toContainText("Chicken coxinha");
  await page.getByRole("link", { name: "Inventory", exact: true }).click();
  await page.getByRole("button", { name: /^See the other/ }).press("Enter");
  const cheese = await openEditor(page, "Semi-cured cheese");
  await type(cheese.getByLabel(/^Price of a/), "300");
  await cheese.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(page.getByText("Saved: Semi-cured cheese.")).toBeVisible();
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Recipes and prices", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cheese bread has the lowest margin" })).toBeVisible();
  await expect(firstProduct(page)).toContainText("Cheese bread");
});

test("a product created today is not in the margin of the days before it", async ({ page }) => {
  await createMeatPie(page);
  await page.goto("/en/results?topic=margin");
  const products = page.getByRole("region", { name: /^French roll brings in/ });
  await products.getByText("See as a table").click();
  await expect(products.getByRole("row", { name: /^Cheese bread/ })).toBeVisible();
  await expect(products.getByRole("row", { name: /^Meat pie/ })).toHaveCount(0);
});

test("a product nobody ordered can be deleted and brought back, and one in an order cannot", async ({ page }) => {
  await createMeatPie(page);
  await openEditor(page, "Meat pie");
  await page.getByRole("button", { name: "Delete product" }).press("Enter");
  await expect(page.getByText("Product deleted: Meat pie.")).toBeVisible();
  await expect(row(page, "Meat pie")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row(page, "Meat pie")).toBeVisible();

  await openOrdersByProduct(page);
  await orderMeatPie(page, await openEditor(page, "Meat pie"));
  await page.goto("/en/products");
  const editor = await openEditor(page, "Meat pie");
  await expect(editor.getByText(/^This product is already in the orders/)).toBeVisible();
  await expect(editor.getByRole("button", { name: "Delete product" })).toHaveCount(0);
});

test("a product in a special order says where to remove it first", async ({ page }) => {
  await createMeatPie(page);
  await page.getByRole("link", { name: "Put it in a special order" }).click();
  await bookMeatPies(page);
  await page.goto("/en/products");
  const editor = await openEditor(page, "Meat pie");
  await expect(
    editor.getByText("This product is in 1 special order. Remove it there first.", { exact: true }),
  ).toBeVisible();
  await expect(editor.getByRole("button", { name: "Delete product" })).toHaveCount(0);
});

test("a new bread is put in an order of the night", async ({ page }) => {
  const editor = await openNewProduct(page);
  await editor.getByLabel("Name", { exact: true }).fill("Rye loaf");
  await type(editor.getByLabel("Sale price, R$ per unit", { exact: true }), "6");
  await editor.getByRole("button", { name: "Add an ingredient" }).press("Enter");
  await editor.getByRole("button", { name: "Wheat flour", exact: true }).press("Enter");
  await type(editor.getByLabel("Wheat flour, in kilograms", { exact: true }), "6");
  await type(editor.getByLabel("Makes, units", { exact: true }), "10");
  await type(editor.getByLabel("Weight of 1 finished unit, g", { exact: true }), "500");
  await editor.getByRole("button", { name: "Create product" }).press("Enter");
  await page.getByRole("link", { name: "Put it in an order" }).click();
  const orders = page.getByRole("dialog", { name: "Rye loaf" });
  await orders.getByRole("button", { name: "Add a customer" }).press("Enter");
  await orders.getByRole("button", { name: "Arco do Vale", exact: true }).press("Enter");
  await orders.getByRole("button", { name: "Save orders" }).press("Enter");
  await expect(page.getByText("Orders saved: Rye loaf.")).toBeVisible();
  await expect(row(page, "Supermercado Arco do Vale")).toContainText("2,912");
});

test("a recipe says that the night was already picked with the previous one", async ({ page }) => {
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await page.goto("/en/products");
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Wheat flour, in kilograms", { exact: true }), "60");
  await expect(editor.getByText("Wednesday night was already picked with the previous recipe.")).toBeVisible();
});
