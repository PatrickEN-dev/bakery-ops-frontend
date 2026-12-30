import { describe, expect, it } from "vitest";
import type { PlannedDelivery } from "./planning";
import type { ProductionRun } from "./production-run";
import {
  firstToRunOut,
  ingredientNeeds,
  missingToPick,
  needWithBalance,
  purchaseCostCents,
  purchasesCausedBy,
  stockCoverage,
  type Forecast,
  type IngredientNeed,
} from "./purchasing";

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
      kind: "bread" as const,
      bakedGrams: 50,
      salePriceCents: 58,
      orderStep: 10,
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
    quantities: [{ productId: "roll", units: 6_000, suggestedUnits: 6_000, isAdjusted: false }],
  },
];

function flourForecast(balanceGrams: number, packsOnTheWay = 0, run = openRun): Forecast {
  return {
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
  };
}

function flourNeed(balanceGrams: number, packsOnTheWay = 0, run = openRun) {
  const [need] = ingredientNeeds(flourForecast(balanceGrams, packsOnTheWay, run));
  return need;
}

describe("ingredientNeeds", () => {
  it("asks for the window plus one average day", () => {
    expect(flourNeed(280_000)).toMatchObject({
      runGrams: 35_000,
      pendingGrams: 245_000,
      minimumGrams: 35_000,
      spareGrams: 0,
      packsToBuy: 0,
    });
  });

  it("rounds the smallest shortage up to a whole pack", () => {
    expect(flourNeed(279_999)).toMatchObject({ missingGrams: 100, packsToBuy: 1 });
  });

  it("plans in steps of 100 g, so the columns on the screen add up", () => {
    const need = flourNeed(283_337);
    expect(need?.pendingGrams).toBe(245_000);
    expect(need).toMatchObject({ balanceGrams: 283_300, spareGrams: 3_300 });
    const oddRun = { ...openRun, orders: [{ customerId: "a", productId: "roll", units: 1_001, originalUnits: 1_001 }] };
    expect(flourNeed(283_337, 0, oddRun)).toMatchObject({ runGrams: 35_000, minimumGrams: 35_000 });
  });

  it("needs seven delivery days plus the minimum before picking", () => {
    const need = flourNeed(140_000);
    expect(need && stockCoverage(need)).toEqual({ lastingDays: 4, neededDays: 8 });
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
      recipes: [],
    };
    const before = flourNeed(260_000);
    const after = flourNeed(260_000 - pickedGrams, 0, pickedRun);
    expect(after?.packsToBuy).toBe(before?.packsToBuy);
    expect(after?.spareGrams).toBe(before?.spareGrams);
  });
});

describe("purchaseCostCents", () => {
  it("adds the price of the packs to buy", () => {
    const needs = [flourNeed(230_000), flourNeed(400_000)].filter((need) => need !== undefined);
    expect(purchaseCostCents(needs)).toBe(2 * 8_750);
  });
});

describe("needWithBalance", () => {
  it("gives the need that a new count would give", () => {
    const need = flourNeed(230_000, 1);
    for (const countedGrams of [0, 199_999, 254_950, 400_000]) {
      expect(need && needWithBalance(need, countedGrams)).toEqual(flourNeed(countedGrams, 1));
    }
  });
});

describe("stockCoverage", () => {
  it("never says a short ingredient lasts as long as it is needed", () => {
    for (let balanceGrams = 200_000; balanceGrams < 280_000; balanceGrams += 700) {
      const need = flourNeed(balanceGrams);
      const coverage = need && stockCoverage(need);
      expect(need?.packsToBuy).toBeGreaterThan(0);
      expect(coverage?.lastingDays).toBeLessThan(coverage?.neededDays ?? 0);
    }
  });

  it("does not round a day that is almost covered up to the day that is needed", () => {
    const need = flourNeed(200_000);
    const almostCovered = need && { ...need, pendingGrams: 70_300, minimumGrams: 10_000, availableGrams: 80_200 };
    expect(almostCovered && stockCoverage(almostCovered)).toEqual({ lastingDays: 7, neededDays: 8 });
  });
});

describe("comparing needs", () => {
  const need = (id: string, availableGrams: number, minimumGrams: number, packsToBuy = 0): IngredientNeed => ({
    ingredient: { id, name: id, supplierId: "mill", packKind: "sack", packGrams: 1_000, packPriceCents: 100 },
    balanceGrams: availableGrams,
    orderedGrams: 0,
    availableGrams,
    runGrams: 0,
    pendingGrams: 0,
    minimumGrams,
    spareGrams: availableGrams - minimumGrams,
    missingGrams: packsToBuy * 1_000,
    packsToBuy,
  });

  it("puts what has to be bought first, then what ends first, and unused ingredients last", () => {
    const needs = [need("unused", 0, 0), need("long", 90, 10), need("short", 95, 10, 1), need("soon", 50, 10)];
    expect(firstToRunOut(needs).map(({ ingredient }) => ingredient.id)).toEqual(["short", "soon", "long", "unused"]);
  });

  it("keeps only the purchases that a change causes or increases", () => {
    const packsCaused = (gramsBefore: number, gramsAfter: number) =>
      purchasesCausedBy(flourForecast(gramsBefore), flourForecast(gramsAfter)).map(({ packsToBuy }) => packsToBuy);
    expect(packsCaused(280_000, 270_000)).toEqual([1]);
    expect(packsCaused(270_000, 240_000)).toEqual([2]);
    expect(packsCaused(270_000, 260_000)).toEqual([]);
    expect(packsCaused(240_000, 270_000)).toEqual([]);
  });
});

describe("missingToPick", () => {
  const GRAMS_OF_THE_NIGHT = 35_000;

  it("names an ingredient only when the stock does not cover the picking of the night", () => {
    expect(missingToPick(flourForecast(GRAMS_OF_THE_NIGHT))).toEqual([]);
    expect(missingToPick(flourForecast(GRAMS_OF_THE_NIGHT - 1))).toMatchObject([{ id: "flour" }]);
  });

  it("ignores what is on the way, which cannot be picked yet", () => {
    expect(missingToPick(flourForecast(0, 100))).toMatchObject([{ id: "flour" }]);
  });

  it("has nothing to name once the ingredients were picked", () => {
    expect(missingToPick(flourForecast(0, 0, { ...openRun, stage: "picked", picked: [], recipes: [] }))).toEqual([]);
  });
});

describe("stockCoverage with enough stock", () => {
  it("never lasts less than needed when nothing has to be bought, before and after the picking", () => {
    const picked: ProductionRun = { ...openRun, stage: "picked", picked: [], recipes: [] };
    for (const run of [openRun, picked]) {
      for (let grams = 200_000; grams <= 320_000; grams += 1_000) {
        const [need] = ingredientNeeds(flourForecast(grams, 0, run));
        const coverage = need ? stockCoverage(need) : null;
        const lastsEnough = (coverage?.lastingDays ?? 0) >= (coverage?.neededDays ?? 0);
        expect(lastsEnough, `${run.stage}, ${grams} g`).toBe(need?.packsToBuy === 0);
      }
    }
  });
});
