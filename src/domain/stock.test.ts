import { describe, expect, it } from "vitest";
import { doubtAboutCount } from "./stock";

const FLOUR = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack" as const,
  packGrams: 25_000,
  packPriceCents: 8_750,
};

describe("doubtAboutCount", () => {
  it("suggests packs when the number typed in kilograms looks like packs", () => {
    expect(doubtAboutCount(FLOUR, 1_747_800, 40_000)).toEqual({ packsIfCountedInPacks: 40 });
  });

  it.each([
    ["is not whole", 40_500],
    ["would still be far from the stock as packs", 10_000],
    ["is zero", 0],
    ["is too large", 6_000_000],
  ])("only asks when the number %s", (_, countedGrams) => {
    expect(doubtAboutCount(FLOUR, 1_747_800, countedGrams)).toEqual({ packsIfCountedInPacks: null });
  });

  it.each([
    ["a common difference", 1_747_800, 1_600_000],
    ["less than 3 times", 60_000, 20_010],
    ["less than one pack, however many times it is", 24_000, 1_000],
    ["an ingredient that had no stock", 0, 500_000],
    ["the same number", 1_747_800, 1_747_800],
  ])("does not ask about %s", (_, gramsBefore, countedGrams) => {
    expect(doubtAboutCount(FLOUR, gramsBefore, countedGrams)).toBeNull();
  });
});
