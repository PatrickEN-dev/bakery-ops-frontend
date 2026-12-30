import { describe, expect, it } from "vitest";
import type { ProductionRun } from "@/domain/production-run";
import { countedIn } from "./counted-numbers";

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
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [{ ingredientId: "flour", grams: 1_000 }] },
});
const catalog = { ingredients: [flour], products: [product("roll"), product("loaf")] };
const order = { customerId: "arco", units: 100, originalUnits: 100 };
const day = {
  productionDate: "2026-08-12",
  orders: [
    { ...order, productId: "roll" },
    { ...order, productId: "loaf" },
  ],
};
const picked = [{ ingredientId: "flour", grams: 2_500 }];
const produced = [
  { productId: "roll", units: 90, unitCostCents: 1 },
  { productId: "loaf", units: 100, unitCostCents: 1 },
];
const dispatched = [
  { customerId: "arco", productId: "roll", units: 100 },
  { customerId: "arco", productId: "loaf", units: 80 },
];

describe("countedIn", () => {
  it.each<[ProductionRun, ReturnType<typeof countedIn>]>([
    [{ ...day, stage: "open" }, {}],
    [{ ...day, stage: "picked", picked }, { picked: { flour: 2_500 } }],
    [
      { ...day, stage: "produced", picked, produced },
      { picked: { flour: 2_500 }, produced: { roll: 90 } },
    ],
    [
      { ...day, stage: "dispatched", picked, produced, dispatched },
      { picked: { flour: 2_500 }, produced: { roll: 90 }, dispatched: { "arco/loaf": 80 } },
    ],
  ])("keeps only what was typed differently in a day that is $stage", (run, counted) => {
    expect(countedIn(run, catalog)).toEqual(counted);
  });
});
