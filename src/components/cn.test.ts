import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { cn } from "./cn";

const styles = readFileSync("src/app/globals.css", "utf8");
const textSizes = [...styles.matchAll(/--text-([a-z-]+): /g)].flatMap(([, name]) =>
  name && !name.includes("--") ? name : [],
);

it("knows every text size of the theme, so a color never takes a size away", () => {
  expect(textSizes.length).toBeGreaterThan(0);
  for (const size of textSizes) expect(cn(`text-${size}`, "text-soft")).toBe(`text-${size} text-soft`);
});

it("lets the last size and the last color win", () => {
  expect(cn("text-note text-soft", "text-body text-ink")).toBe("text-body text-ink");
});
