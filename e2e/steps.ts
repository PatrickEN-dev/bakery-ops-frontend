import type { Locator, Page } from "@playwright/test";

const SHEET_LAYOUT_WIDTH = 900;
export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < SHEET_LAYOUT_WIDTH;

export async function openMenuOnPhone(page: Page) {
  if (isPhone(page)) await page.getByRole("button", { name: "More", exact: true }).press("Enter");
}

export const row = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^Change ${name}`) });

export async function openEditor(page: Page, name: string): Promise<Locator> {
  await row(page, name).press("Enter");
  const editor = page.getByRole("dialog");
  await editor.getByRole("heading", { level: 2 }).waitFor();
  return editor;
}

export async function type(field: Locator, value: string) {
  await field.focus();
  await field.pressSequentially(value);
  await field.press("Enter");
}

export async function changeOrder(page: Page, bread: string, customer: string, units: string) {
  const editor = await openEditor(page, bread);
  await type(editor.getByLabel(`${customer}, ${bread}`, { exact: true }), units);
  await editor.getByRole("button", { name: "Save orders" }).press("Enter");
  await page.getByText(`Orders saved: ${bread}.`).waitFor();
}
