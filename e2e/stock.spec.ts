import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { buyMissingChicken, choose, openEditor, row, type } from "./steps";

const PACK_WEIGHT = "Weight of the pack, kg";
const PACK_PRICE = "Price of the pack, R$";

const save = (editor: Locator) => editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
const open = (editor: Locator, section: string | RegExp) =>
  editor.getByRole("button", { name: section, exact: true }).press("Enter");
const mark = (editor: Locator, allergen: string) => editor.getByRole("checkbox", { name: allergen }).press("Space");

async function openStock(page: Page) {
  await page.goto("/en/inventory");
  await page.getByRole("button", { name: /^See the other/ }).press("Enter");
}

async function openOtherPurchase(page: Page, ingredient: string): Promise<Locator> {
  await page.getByRole("button", { name: "Write down another purchase" }).press("Enter");
  const purchase = page.getByRole("dialog", { name: "Write down another purchase" });
  await purchase.getByLabel("What did you buy?").selectOption(ingredient);
  return purchase;
}

test("an ingredient is created in the stock, with its allergens, before any recipe has it", async ({ page }) => {
  await page.goto("/en/inventory");
  await page.getByRole("button", { name: "New ingredient" }).press("Enter");
  const editor = page.getByRole("dialog", { name: "New ingredient" });
  const create = editor.getByRole("button", { name: "Create ingredient" });
  await create.press("Enter");
  await expect(editor.getByText("Write the name of the ingredient.")).toBeVisible();
  await editor.getByLabel("Name", { exact: true }).fill("Sesame seeds");
  await create.press("Enter");
  await expect(editor.getByText("Say how much the pack weighs.")).toBeVisible();
  await type(editor.getByLabel(PACK_WEIGHT), "5");
  await type(editor.getByLabel(PACK_PRICE), "95");
  await open(editor, "Allergens: not marked yet");
  await mark(editor, "Sesame");
  await expect(editor.getByRole("button", { name: "Allergens: sesame" })).toBeVisible();
  await create.press("Enter");
  await expect(page.getByText("Ingredient created: Sesame seeds.")).toBeVisible();
  await expect(row(page, "Sesame seeds")).toBeVisible();

  await openStock(page);
  const saved = await openEditor(page, "Sesame seeds");
  await expect(saved.getByRole("button", { name: "Allergens: sesame" })).toBeVisible();
  await expect(saved.getByText("Price from August 12")).toBeVisible();
  await open(saved, "Name and pack");
  await saved.getByRole("button", { name: "Delete ingredient" }).press("Enter");
  await expect(page.getByText("Ingredient deleted: Sesame seeds.")).toBeVisible();
  await expect(row(page, "Sesame seeds")).toHaveCount(0);
  await undo(page);
  await expect(row(page, "Sesame seeds")).toBeVisible();
});

test("a wrong name and a wrong pack are corrected, and the site asks the price of the new pack", async ({ page }) => {
  await openStock(page);
  const editor = await openEditor(page, "Salt");
  await open(editor, "Name and pack");
  await editor.getByLabel("Name", { exact: true }).fill("Wheat flour");
  await save(editor);
  await expect(editor.getByText("There is already an ingredient with this name.")).toBeVisible();
  await editor.getByLabel("Name", { exact: true }).fill("Fine salt");
  await editor.getByLabel("Kind of pack").selectOption("Box");
  await type(editor.getByLabel(PACK_WEIGHT), "10");
  await save(editor);
  const question = page.getByRole("dialog", { name: "How much is 1 box of 10 kg?" });
  await expect(question.getByText("Fine salt: the pack goes from 25 kg to 10 kg.")).toBeVisible();
  await expect(question.getByRole("button", { name: "R$40.00, the same price", exact: true })).toBeVisible();
  await question.getByRole("button", { name: "R$16.00, the same price per kilogram" }).press("Enter");
  await expect(row(page, "Fine salt")).toBeFocused();

  await openStock(page);
  const corrected = await openEditor(page, "Fine salt");
  await expect(corrected.getByLabel("Price of a 10 kg box, R$")).toHaveValue("16.00");
  await page.keyboard.press("Escape");
  const again = await openEditor(page, "Fine salt");
  await open(again, "Name and pack");
  await again.getByLabel("Name", { exact: true }).fill("Salt");
  await save(again);
  await undo(page);
  await expect(row(page, "Fine salt")).toBeVisible();
});

test("the weight of a pack waits for the purchase that is on the way", async ({ page }) => {
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Fresh yeast");
  await open(editor, "Name and pack");
  await expect(editor.getByText(/^There is a purchase on the way\./)).toBeVisible();
  await expect(editor.getByLabel(PACK_WEIGHT)).toHaveCount(0);
});

test("another purchase is written down and stays on the way with its price", async ({ page }) => {
  await page.goto("/en/inventory");
  await page.getByRole("button", { name: "Write down another purchase" }).press("Enter");
  const purchase = page.getByRole("dialog", { name: "Write down another purchase" });
  await purchase.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(purchase.getByText("Choose the ingredient.")).toBeVisible();
  await purchase.getByLabel("What did you buy?").selectOption("Salt");
  await purchase.getByRole("button", { name: /^Increase/ }).press("Enter");
  await type(purchase.getByLabel(PACK_PRICE), "45");
  await expect(purchase.getByRole("status")).toHaveText("R$90.00");
  await purchase.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(page.getByText("Purchase noted: 2 sacks of salt.")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /^Receive 2 sacks of salt$/i }).press("Enter");
  const arrival = page.getByRole("dialog", { name: "What arrived?" });
  await expect(arrival.getByLabel(/^Price on the invoice, .* Salt$/)).toHaveValue("45.00");
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await page.getByRole("button", { name: /^See the other/ }).press("Enter");
  const salt = await openEditor(page, "Salt");
  await expect(salt.getByLabel("Price of a 25 kg sack, R$")).toHaveValue("45.00");
  await expect(salt.getByText("Price from August 12")).toBeVisible();
});

test("a purchase that is already here goes straight to the panel of what arrived", async ({ page }) => {
  await page.goto("/en/inventory");
  const purchase = await openOtherPurchase(page, "Margarine");
  await choose(page, "It is already here");
  await purchase.getByRole("button", { name: "Write it down" }).press("Enter");
  await page
    .getByRole("dialog", { name: "What arrived?" })
    .getByRole("button", { name: "Confirm arrival" })
    .press("Enter");
  await page.getByRole("button", { name: "Stock history" }).press("Enter");
  const history = page.getByRole("dialog", { name: "Stock history" });
  await expect(history.getByText(/^Picking for Tuesday night, Aug 11/).first()).toBeVisible();
  await choose(page, "Purchases");
  const purchases = history.getByRole("listitem");
  await expect(purchases.first()).toContainText("Margarine");
  await expect(purchases.first()).toContainText(/Purchase from .+, Aug 12/);
  await expect(history.getByText(/Picking/)).toHaveCount(0);
});

test("the allergens of an ingredient are corrected and can be undone", async ({ page }) => {
  await openStock(page);
  const editor = await openEditor(page, "Salt");
  await open(editor, "Allergens: none");
  await mark(editor, "Fish");
  await save(editor);
  await openStock(page);
  const saved = await openEditor(page, "Salt");
  await open(saved, "Allergens: fish");
  await mark(saved, "None of these");
  await save(saved);
  await undo(page);
  await expect((await openEditor(page, "Salt")).getByRole("button", { name: "Allergens: fish" })).toBeVisible();
});

test("the panel of an ingredient lists the products that have it", async ({ page }) => {
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Wheat flour");
  await open(editor, "Changes the cost of 8 products");
  const roll = editor.getByRole("listitem").filter({ hasText: "French roll" }).first();
  await expect(roll).toContainText("One batch makes 1,400 units");
  await expect(roll).toContainText("50 kg");
});

test("only old prices are said, and they are confirmed together", async ({ page }) => {
  await page.goto("/en/inventory");
  const oldPrices = page.getByRole("button", { name: "2 prices are over 30 days old" });
  await expect(page.getByText(/^What is in stock today is worth R\$/)).toBeVisible();
  await expect(oldPrices).toHaveCount(0);
  await buyMissingChicken(page);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("bakery-ops-demo") ?? "{}");
    for (const ingredient of saved.state.catalogItems.ingredients) {
      if (["salt", "sugar"].includes(ingredient.id)) ingredient.pricedOn = "2026-07-01";
    }
    localStorage.setItem("bakery-ops-demo", JSON.stringify(saved));
  });
  await page.reload();
  await oldPrices.press("Enter");
  const editor = page.getByRole("dialog", { name: "Old prices" });
  await expect(editor.getByText("1 sack of 25 kg, price from July 1")).toHaveCount(2);
  await type(editor.getByLabel(/^Price .* Salt$/), "42");
  await editor.getByRole("button", { name: "Prices are right" }).press("Enter");
  await expect(page.getByText("Prices confirmed.")).toBeVisible();
  await expect(oldPrices).toHaveCount(0);
  await undo(page);
  await expect(oldPrices).toBeVisible();
});

test("the name of a supplier is corrected where it is chosen", async ({ page }) => {
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Wheat flour");
  await editor.getByRole("button", { name: /^Change the supplier/ }).press("Enter");
  await expect(editor.getByText("Counts for wheat flour and brioche premix")).toBeVisible();
  await editor.getByLabel("Name of the supplier").fill("Moinho Vento Leste");
  await save(editor);
  await page.reload();
  const premix = await openEditor(page, "Brioche premix");
  await expect(premix.getByRole("button", { name: "Change the supplier, Moinho Vento Leste" })).toBeVisible();
});

test("a recipe says how long the dough mixes and how many days the product keeps", async ({ page }) => {
  await page.goto("/en/products");
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Keeps for, days"), "0");
  await expect(editor.getByText("Type a whole number from 1 to 365.")).toBeVisible();
  await type(editor.getByLabel("Keeps for, days"), "4");
  await type(editor.getByLabel("Mix for, minutes (optional)"), "15");
  await editor.getByRole("button", { name: "Save recipe" }).press("Enter");
  await page.reload();
  const saved = await openEditor(page, "French roll");
  await expect(saved.getByLabel("Keeps for, days")).toHaveValue("4");
  await expect(saved.getByLabel("Mix for, minutes (optional)")).toHaveValue("15");

  await page.goto("/en/production?item=dough-french-roll");
  const dough = page.getByRole("dialog");
  await expect(dough.getByText("Mix for 15 minutes.")).toBeVisible();
  await expect(dough.getByText(/^Each raw piece weighs 58 to 62/)).toBeVisible();
});
