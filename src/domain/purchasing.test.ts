import { describe, expect, it } from "vitest";
import type { PlannedDelivery } from "./planning";
import type { ProductionRun } from "./production-run";
import { ingredientNeeds, stockCoverage } from "./purchasing";

const catalog = {
  ingredients: [
    {
      id: "flour",
      name: "Flour",
      supplierId: "mill",
      packKind: "sack" as const,
      packGrams: 25_000,
      packPriceCents: 8_750,
    },
  ],
  products: [
    {
      id: "roll",
      name: "Roll",
      bakedGrams: 50,
      salePriceCents: 58,
      recipe: { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: 35_000 }] },
    },
  ],
};

const openRun: ProductionRun = {
  productionDate: "2026-08-12",
  stage: "open",
  orders: [{ customerId: "a", productId: "roll", units: 1_000, originalUnits: 1_000 }],
};

const plannedDeliveries: PlannedDelivery[] = [
  {
    deliveryDate: "2026-08-14",
    productionDate: "2026-08-13",
    quantities: [{ productId: "roll", units: 6_000, suggestedUnits: 6_000, isAdjusted: false, occurrences: [] }],
  },
];

function flourNeed(balanceGrams: number, packsOnTheWay = 0, run = openRun) {
  const [need] = ingredientNeeds({
    catalog,
    run,
    plannedDeliveries,
    stock: {
      balances: [{ ingredientId: "flour", grams: balanceGrams }],
      openPurchases:
        packsOnTheWay > 0
          ? [
              {
                id: "purchase-1",
                supplierId: "mill",
                placedAt: "2026-08-12T10:00:00Z",
                items: [{ ingredientId: "flour", packs: packsOnTheWay, packPriceCents: 8_750 }],
              },
            ]
          : [],
      movements: [],
    },
  });
  return need;
}

describe("ingredientNeeds", () => {
  it("asks for the window plus one average day", () => {
    expect(flourNeed(280_000)).toMatchObject({
      runGrams: 35_000,
      pendingGrams: 245_000,
      minimumGrams: 35_000,
      projectedGrams: 35_000,
      packsToBuy: 0,
    });
  });

  it("rounds the smallest shortage up to a whole pack", () => {
    expect(flourNeed(279_999)).toMatchObject({ missingGrams: 100, packsToBuy: 1 });
  });

  it("plans in steps of 100 g, so the columns on the screen add up", () => {
    const need = flourNeed(283_337);
    expect(need?.pendingGrams).toBe(245_000);
    expect(need).toMatchObject({ balanceGrams: 283_300, projectedGrams: 38_300 });
    const oddRun = { ...openRun, orders: [{ customerId: "a", productId: "roll", units: 1_001, originalUnits: 1_001 }] };
    expect(flourNeed(283_337, 0, oddRun)).toMatchObject({ runGrams: 35_000, minimumGrams: 35_000 });
  });

  it("needs seven delivery days plus the minimum before picking", () => {
    const need = flourNeed(140_000);
    expect(need && stockCoverage(need)).toEqual({ coveredDays: 4, neededDays: 8 });
  });

  it("stops asking once the purchase is on the way", () => {
    expect(flourNeed(230_000)?.packsToBuy).toBe(2);
    expect(flourNeed(230_000, 2)).toMatchObject({ availableGrams: 280_000, missingGrams: 0, packsToBuy: 0 });
  });

  it("does not count the current run twice after picking", () => {
    const pickedGrams = 35_000;
    const pickedRun: ProductionRun = {
      ...openRun,
      stage: "picked",
      picked: [{ ingredientId: "flour", grams: pickedGrams }],
    };
    const before = flourNeed(260_000);
    const after = flourNeed(260_000 - pickedGrams, 0, pickedRun);
    expect(after?.packsToBuy).toBe(before?.packsToBuy);
    expect(after?.projectedGrams).toBe(before?.projectedGrams);
  });
});
