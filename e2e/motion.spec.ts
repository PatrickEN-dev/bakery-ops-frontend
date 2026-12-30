import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { choose, row } from "./steps";

test.use({ reducedMotion: "no-preference" });

const CUSTOMER = "Supermercado Arco do Vale";

async function watchMovements(page: Page) {
  let started: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "debug") started.push(message.text());
  });
  await page.addInitScript(() =>
    addEventListener("animationstart", ({ animationName }) => console.debug(animationName)),
  );
  return async () => {
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map(({ finished }) => finished)));
    const counts = Object.fromEntries(
      [...Map.groupBy(started, (name) => name)].map(([name, all]) => [name, all.length]),
    );
    started = [];
    return counts;
  };
}

async function openScreen(page: Page, screen: "Orders" | "Inventory") {
  await page.getByRole("link", { name: screen, exact: true }).click();
  await expect(row(page, screen === "Orders" ? CUSTOMER : "Wheat flour")).toBeVisible();
}

test("the rows of a screen slide in every time it is opened", async ({ page }) => {
  const movements = await watchMovements(page);
  await page.goto("/en/orders");
  await expect(row(page, CUSTOMER)).toBeVisible();
  const everyRow = { slide: await page.getByRole("main").getByRole("listitem").count() };
  expect(await movements()).toEqual(everyRow);

  await openScreen(page, "Inventory");
  await movements();
  await openScreen(page, "Orders");
  expect(await movements()).toEqual(everyRow);

  await openScreen(page, "Inventory");
  await movements();
  await page.goBack();
  await expect(row(page, CUSTOMER)).toBeVisible();
  expect(await movements()).toEqual(everyRow);
});

test("a screen left before its rows arrive moves again the next time", async ({ page }) => {
  const movements = await watchMovements(page);
  await page.goto("/en/orders");
  await openScreen(page, "Inventory");
  await movements();
  await openScreen(page, "Orders");
  expect(await movements()).toEqual({ slide: await page.getByRole("main").getByRole("listitem").count() });
});

test("another grouping or period does not move the screen in again", async ({ page }) => {
  const movements = await watchMovements(page);
  await page.goto("/en/orders");
  await expect(row(page, CUSTOMER)).toBeVisible();
  await movements();
  await choose(page, "By bread");
  expect(await movements()).toEqual({ clear: 1 });

  await page.goto("/en/results");
  await expect(page.getByRole("tablist")).toBeVisible();
  await movements();
  await choose(page, "28 days");
  expect(await movements()).toEqual({ clear: 1, draw: expect.any(Number) });
});

test("nothing moves for a person who asked for less motion", async ({ page }) => {
  const movements = await watchMovements(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/en", "/en/orders", "/en/results"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    expect(await movements()).toEqual({});
  }
});
