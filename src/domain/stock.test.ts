import { describe, expect, it } from "vitest";
import {
  arrivalsOf,
  doubtAboutCount,
  isOnTheWay,
  undoneMovementIds,
  type OpenPurchase,
  type StockMovement,
} from "./stock";

const FLOUR = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack" as const,
  packGrams: 25_000,
  packPriceCents: 8_750,
};

const purchase = (expectedOn: string, ingredientId: string, packs: number): OpenPurchase => ({
  id: `${expectedOn}/${ingredientId}`,
  supplierId: "mill",
  placedAt: "2026-08-11T12:00:00Z",
  expectedOn,
  isRest: false,
  items: [{ ingredientId, packs, packPriceCents: 8_750 }],
});

describe("isOnTheWay", () => {
  it("only finds what an open purchase has", () => {
    const purchases = [purchase("2026-08-12", "flour", 2)];
    expect(isOnTheWay("flour", purchases)).toBe(true);
    expect(isOnTheWay("salt", purchases)).toBe(false);
  });
});

describe("undoneMovementIds", () => {
  it("has the movements that a later one takes back", () => {
    const received: StockMovement = {
      id: "movement-1",
      occurredAt: "2026-08-12T12:00:00Z",
      kind: "purchase",
      ingredientId: "flour",
      grams: 25_000,
      valueCents: 8_750,
    };
    const takenBack: StockMovement = { ...received, id: "movement-2", kind: "correction", undoes: "movement-1" };
    expect(undoneMovementIds([takenBack, received])).toEqual(new Set(["movement-1"]));
  });
});

describe("arrivalsOf", () => {
  it("gives the grams of one ingredient and the day of each purchase", () => {
    const purchases = [
      purchase("2026-08-12", "flour", 2),
      purchase("2026-08-13", "salt", 9),
      purchase("2026-08-14", "flour", 1),
    ];
    expect(arrivalsOf(purchases, FLOUR)).toEqual([
      { on: "2026-08-12", grams: 50_000 },
      { on: "2026-08-14", grams: 25_000 },
    ]);
  });
});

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
