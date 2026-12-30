import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openEditor, type } from "./steps";

const screens = [
  { path: "/en", title: "Next bake", answer: "Bake 6,972 units" },
  { path: "/en/day-close", title: "Day close", answer: "Pick the ingredients" },
  { path: "/en/week", title: "Week", answer: "Saturday is the busiest night" },
  { path: "/en/inventory", title: "Inventory", answer: "Nothing to buy" },
  { path: "/en/recipes", title: "Recipes", answer: "Cheese bread earns the least" },
  { path: "/en/charts", title: "Charts", answer: "Sales are almost the same as in the 28 days before" },
  { path: "/en/spreadsheets", title: "Spreadsheets", answer: "Bring in a spreadsheet" },
  { path: "/pt-BR", title: "Fornada", answer: "Assar 6.972 unidades" },
  { path: "/pt-BR/day-close", title: "Fechamento", answer: "Separar os ingredientes" },
  { path: "/pt-BR/week", title: "Semana", answer: "Sábado é a noite mais pesada" },
  { path: "/pt-BR/inventory", title: "Estoque", answer: "Nada para comprar" },
  { path: "/pt-BR/recipes", title: "Receitas", answer: "Pão de queijo é o que menos rende" },
  { path: "/pt-BR/charts", title: "Gráficos", answer: "Vendemos quase o mesmo que nos 28 dias anteriores" },
  { path: "/pt-BR/spreadsheets", title: "Planilhas", answer: "Traga uma planilha" },
];

const NARROWEST_PHONE = 320;
const SMALLEST_SIDE_BY_SIDE = 900;

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectAccessible(page: Page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map(({ finished }) => finished)));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

for (const { path, title, answer } of screens) {
  test(`${path} answers its question, is accessible and fits the window`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: answer })).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Padaria Modelo`);
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
    for (const width of [NARROWEST_PHONE, SMALLEST_SIDE_BY_SIDE]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoSidewaysScroll(page);
    }
  });
}

const editors = [
  { path: "/en", row: "French roll", field: "Arco do Vale, French roll" },
  { path: "/en/week", row: "Saturday", field: "White loaf for Sunday" },
  { path: "/en/inventory", row: "Wheat flour", field: "Wheat flour in stock, in kilograms" },
  { path: "/en/recipes", row: "Cheese bread", field: "Sale price of Cheese bread, in reais" },
];

for (const { path, row, field } of editors) {
  test(`the editor of ${path} is accessible, also with a refused number and with the question open`, async ({
    page,
  }) => {
    await page.goto(path);
    const editor = await openEditor(page, row);
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
    const input = editor.getByLabel(field, { exact: true });
    await type(input, "7");
    await type(input, "7x");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expectAccessible(page);
    await editor.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog", { name: "Save the changes?" })).toBeVisible();
    await expectAccessible(page);
  });
}

test("the root address follows the language of the browser", async ({ browser }) => {
  for (const [locale, address] of [
    ["pt-BR", "/pt-BR"],
    ["de-DE", "/en"],
  ]) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`${address}$`));
    await context.close();
  }
});
