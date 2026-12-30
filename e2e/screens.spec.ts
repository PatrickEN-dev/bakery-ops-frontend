import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

const screens = [
  { path: "/en", title: "Next bake", content: "French roll" },
  { path: "/en/week", title: "Week", content: "French roll" },
  { path: "/en/inventory", title: "Inventory", content: "Wheat flour" },
  { path: "/en/recipes", title: "Recipes", content: "French roll" },
  { path: "/en/day-close", title: "Day close", content: "Wheat flour" },
  { path: "/en/charts", title: "Charts", content: "French roll" },
  { path: "/pt-BR", title: "Próxima fornada", content: "Pão francês" },
  { path: "/pt-BR/week", title: "Semana", content: "Pão francês" },
  { path: "/pt-BR/inventory", title: "Estoque", content: "Farinha de trigo" },
  { path: "/pt-BR/recipes", title: "Receitas", content: "Pão francês" },
  { path: "/pt-BR/day-close", title: "Fechamento", content: "Farinha de trigo" },
  { path: "/pt-BR/charts", title: "Gráficos", content: "Pão francês" },
];

for (const { path, title, content } of screens) {
  test(`${path} is accessible and fits the window`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Padaria Modelo`);
    if (!path.endsWith("/week")) await expect(page.getByText(content).first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const closedSections = await page.locator("main summary").all();
    for (const summary of closedSections) await summary.click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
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
