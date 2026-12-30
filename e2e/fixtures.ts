import { expect, test as base } from "@playwright/test";

const WEDNESDAY_AT_NOON = new Date("2026-08-12T12:00:00-03:00");

export const test = base.extend<{ consoleProblems: string[] }>({
  consoleProblems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
      });
      await page.clock.setFixedTime(WEDNESDAY_AT_NOON);
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
