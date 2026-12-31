import { expect, type Locator, type Page } from "@playwright/test";

const SHEET_LAYOUT_WIDTH = 900;
export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < SHEET_LAYOUT_WIDTH;

export async function openMenuOnPhone(page: Page) {
  if (isPhone(page)) await page.getByRole("button", { name: "More", exact: true }).press("Enter");
}

export const row = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^Change ${name}`) });

export async function openEditor(page: Page, name: string): Promise<Locator> {
  await row(page, name).press("Enter");
  const editor = page.getByRole("dialog", { name });
  await editor.waitFor();
  return editor;
}

export async function type(field: Locator, value: string) {
  await field.focus();
  await field.pressSequentially(value);
  await field.press("Enter");
}

export async function buyMissingChicken(page: Page) {
  await page.getByRole("button", { name: "I bought it" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Nothing to buy" })).toBeFocused();
}

export async function countStock(page: Page, ingredient: string, kilograms: string) {
  const editor = await openEditor(page, ingredient);
  await type(editor.getByLabel(`${ingredient} in stock, in kilograms`), kilograms);
  await editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
}

export async function answerCountQuestion(page: Page, answer: string) {
  const question = page.getByRole("dialog", { name: "Is this difference right?" });
  await question.getByRole("button", { name: answer }).press("Enter");
  await expect(question).toHaveCount(0);
}

export async function openArrival(page: Page, ingredient: string): Promise<Locator> {
  await page.getByRole("button", { name: new RegExp(`^Receive .* of ${ingredient}$`, "i") }).press("Enter");
  const arrival = page.getByRole("dialog", { name: "What arrived?" });
  await arrival.waitFor();
  return arrival;
}

export async function cancelPurchase(page: Page, ingredient: string) {
  const arrival = await openArrival(page, ingredient);
  await arrival.getByRole("button", { name: "Cancel purchase" }).press("Enter");
  await expect(arrival).toHaveCount(0);
}

export async function confirmStep(page: Page, name: string) {
  const confirm = page.getByRole("button", { name });
  await expect(confirm).toBeEnabled();
  await confirm.press("Enter");
}

export async function choose(page: Page, option: string) {
  const radio = page.getByRole("radio", { name: option });
  await radio.click({ force: true });
  await expect(radio).toBeChecked();
}

export async function showOrdersByProduct(page: Page) {
  await choose(page, "By product");
}

export async function openOrdersByProduct(page: Page) {
  await page.goto("/en/orders");
  await showOrdersByProduct(page);
}

export async function changeOrder(page: Page, product: string, customer: string, units: string) {
  const editor = await openEditor(page, product);
  await type(editor.getByLabel(`${customer}, ${product}`, { exact: true }), units);
  await editor.getByRole("button", { name: "Save orders" }).press("Enter");
  await page.getByText(`Orders saved: ${product}.`).waitFor();
}
