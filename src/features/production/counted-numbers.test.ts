import { describe, expect, it } from "vitest";
import type { ProductionRun } from "@/domain/production-run";
import { nightOn } from "@/domain/test-night";
import { countedInLastStep, hasCountsToConfirm, withCounts } from "./counted-numbers";

const flour = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack" as const,
  packGrams: 1,
  packPriceCents: 1,
};
const product = (id: string) => ({
  id,
  name: id,
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [{ ingredientId: "flour", grams: 1_000 }] },
});
const catalog = { ingredients: [flour], products: [product("roll"), product("loaf")] };
const order = { customerId: "arco", units: 100, originalUnits: 100 };
const day = {
  ...nightOn("2026-08-12"),
  orders: [
    { ...order, productId: "roll" },
    { ...order, productId: "loaf" },
  ],
};
const picking = { picked: [{ ingredientId: "flour", grams: 2_500, packGrams: 1_000, packPriceCents: 1 }], recipes: [] };
const production = {
  ...picking,
  produced: [
    { productId: "roll", units: 90, unitCostCents: 1 },
    { productId: "loaf", units: 100, unitCostCents: 1 },
  ],
  pickedCostCents: 2_500,
  extraUse: [],
};
const dispatched = [
  { customerId: "arco", productId: "roll", units: 100 },
  { customerId: "arco", productId: "loaf", units: 80 },
];

describe("countedInLastStep", () => {
  it.each<[ProductionRun, ReturnType<typeof countedInLastStep>]>([
    [{ ...day, stage: "open" }, {}],
    [{ ...day, stage: "picked", ...picking }, { picked: { flour: 2_500 } }],
    [{ ...day, stage: "produced", ...production }, { produced: { roll: 90 } }],
    [{ ...day, stage: "dispatched", ...production, dispatched }, { dispatched: { "arco/loaf": 80 } }],
  ])("keeps only what was typed differently in the last step of a day that is $stage", (run, counted) => {
    expect(countedInLastStep(run, catalog)).toEqual(counted);
  });
});

describe("hasCountsToConfirm", () => {
  const nothing = { picked: {}, produced: {}, dispatched: {} };

  it.each([
    ["open", { ...nothing, picked: { flour: 1 } }, true],
    ["picked", { ...nothing, picked: { flour: 1 } }, false],
    ["picked", { ...nothing, dispatched: { roll: 1 } }, true],
    ["produced", { ...nothing, produced: { roll: 1 } }, false],
    ["dispatched", { ...nothing, dispatched: { roll: 1 } }, false],
    ["open", nothing, false],
  ] as const)("on a day that is %s, only the steps ahead can lose a number", (stage, counted, isExpected) => {
    expect(hasCountsToConfirm(counted, stage)).toBe(isExpected);
  });
});

describe("withCounts", () => {
  it("keeps the other numbers and forgets what goes back to the expected one", () => {
    const counted = withCounts({ roll: 90, loaf: 80 }, [
      { key: "roll", counted: 100, expected: 100 },
      { key: "bun", counted: 5, expected: 6 },
    ]);
    expect(counted).toEqual({ loaf: 80, bun: 5 });
  });
});
