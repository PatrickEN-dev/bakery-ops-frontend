import type { Locator, Page } from "@playwright/test";

const SHEET_LAYOUT_WIDTH = 900;
export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < SHEET_LAYOUT_WIDTH;

export async function openMenuOnPhone(page: Page) {
  if (isPhone(page)) await page.getByRole("button", { name: "More", exact: true }).press("Enter");
}

export async function expandOnPhone(page: Page, row: string) {
  if (isPhone(page)) await page.locator("summary").filter({ hasText: row }).first().press("Enter");
}

export async function type(field: Locator, value: string) {
  await field.focus();
  await field.pressSequentially(value);
  await field.press("Enter");
}
