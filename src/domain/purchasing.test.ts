import { describe, expect, it } from "vitest";
import { addDays, previousProductionDate, USUAL_WORK_DAYS, type IsoDate } from "./calendar";
import type { PlannedDelivery } from "./planning";
import type { ProductionRun } from "./production-run";
import { withSpecialOrders, type SpecialOrder } from "./special-order";
import {
  firstToRunOut,
  ingredientNeeds,
  isOnlyForSpecialOrders,
  lateArrivals,
  missingToPick,
  neededDays,
  needWithBalance,
  purchaseCostCents,
  purchasesCausedBy,
  shelfDays,
  suggestPurchases,
  weekValue,
  type Forecast,
  type IngredientNeed,
} from "./purchasing";
import { nightOn } from "./test-night";

const WEDNESDAY = "2026-08-12";
const GRAMS_OF_A_DELIVERY = 35_000;
const PACK_GRAMS = 25_000;

const flour = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack" as const,
  packGrams: PACK_GRAMS,
  packPriceCents: 8_750,
};
const roll = {
  id: "roll",
  name: "Roll",
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: GRAMS_OF_A_DELIVERY }] },
};
const catalog = {
  suppliers: [
    { id: "mill", name: "Mill", leadDays: 2 },
    { id: "neighbour", name: "Neighbour", leadDays: 1 },
  ],
  ingredients: [flour],
  products: [roll],
};

const plannedDeliveriesAfter = (productionDate: IsoDate): PlannedDelivery[] =>
  [2, 3, 4, 5, 6, 7].map((days) => {
    const deliveryDate = addDays(productionDate, days);
    return {
      deliveryDate,
      productionDate: previousProductionDate(deliveryDate),
      quantities: [{ productId: "roll", units: 1_000, suggestedUnits: 1_000, isAdjusted: false }],
    };
  });

const withoutBread = (deliveries: readonly PlannedDelivery[]): PlannedDelivery[] =>
  deliveries.map((delivery) => ({ ...delivery, quantities: [] }));

type Situation = {
  balanceGrams: number;
  arrivals?: { on: IsoDate; packs: number }[];
  productionDate?: IsoDate;
  stage?: "open" | "picked";
  units?: number;
  specialOrders?: SpecialOrder[];
};

function flourForecast({
  balanceGrams,
  arrivals = [],
  productionDate = WEDNESDAY,
  stage = "open",
  units = 1_000,
  specialOrders = [],
}: Situation): Forecast {
  const orders = [{ customerId: "a", productId: "roll", units, originalUnits: units }];
  const night = { ...nightOn(productionDate), orders };
  const run: ProductionRun = stage === "open" ? { ...night, stage } : { ...night, stage, picked: [], recipes: [] };
  return {
    catalog,
    run: withSpecialOrders(run, specialOrders, catalog.products),
    workDays: USUAL_WORK_DAYS,
    plannedDeliveries: plannedDeliveriesAfter(productionDate),
    specialOrders,
    stock: {
      balances: [{ ingredientId: "flour", grams: balanceGrams }],
      openPurchases: arrivals.map(({ on, packs }) => ({
        id: `purchase-${on}`,
        supplierId: "mill",
        placedAt: "2026-08-12T10:00:00Z",
        expectedOn: on,
        isRest: false,
        items: [{ ingredientId: "flour", packs, packPriceCents: 8_750 }],
      })),
      receipts: [],
      movements: [],
      lots: [],
    },
  };
}

function flourNeed(situation: Situation): IngredientNeed {
  const [need] = ingredientNeeds(flourForecast(situation));
  if (!need) throw new Error("The forecast has no flour");
  return need;
}

function flourPurchase(situation: Situation) {
  const forecast = flourForecast(situation);
  const [purchase] = suggestPurchases(ingredientNeeds(forecast), forecast);
  return purchase;
}

describe("ingredientNeeds", () => {
  it("asks for every night of the week plus one average day", () => {
    const need = flourNeed({ balanceGrams: 280_000 });
    expect(need).toMatchObject({ pendingGrams: 245_000, minimumGrams: 35_000, spareGrams: 0, packsToBuy: 0 });
    expect(need.nights).toEqual([
      { productionDate: "2026-08-12", deliveryDays: 1, grams: 35_000 },
      { productionDate: "2026-08-13", deliveryDays: 1, grams: 35_000 },
      { productionDate: "2026-08-14", deliveryDays: 1, grams: 35_000 },
      { productionDate: "2026-08-15", deliveryDays: 2, grams: 70_000 },
      { productionDate: "2026-08-17", deliveryDays: 1, grams: 35_000 },
      { productionDate: "2026-08-18", deliveryDays: 1, grams: 35_000 },
    ]);
  });

  it("rounds the smallest shortage up to a whole pack", () => {
    expect(flourNeed({ balanceGrams: 279_999 })).toMatchObject({ missingGrams: 100, packsToBuy: 1 });
  });

  it("plans in steps of 100 g, so the numbers on the screen add up", () => {
    expect(flourNeed({ balanceGrams: 283_337 })).toMatchObject({ balanceGrams: 283_300, spareGrams: 3_300 });
    const odd = flourNeed({ balanceGrams: 283_337, units: 1_001 });
    expect(odd).toMatchObject({ pendingGrams: 245_100, minimumGrams: 35_100 });
  });

  const rollsFor = (deliveryDate: IsoDate, units = 1_000): SpecialOrder => ({
    id: `rolls-${deliveryDate}`,
    customerName: "Party",
    deliveryDate,
    items: [{ productId: "roll", units }],
  });

  it("reserves what the special orders use on their nights, and leaves the reserve of one day alone", () => {
    const tonight = rollsFor("2026-08-13");
    const later = rollsFor("2026-08-17", 2_000);
    const need = flourNeed({ balanceGrams: 280_000, specialOrders: [tonight, later] });
    expect(need).toMatchObject({
      pendingGrams: 350_000,
      bookedGrams: 105_000,
      bookedBy: [tonight, later],
      minimumGrams: 35_000,
      missingGrams: 105_000,
    });
    expect(need.nights.map(({ grams }) => grams)).toEqual([70_000, 35_000, 35_000, 140_000, 35_000, 35_000]);
    expect(isOnlyForSpecialOrders(need)).toBe(false);
  });

  it("asks for a pack exactly when the picking would miss what only a special order uses", () => {
    for (let units = 1; units <= 3_000; units += 7) {
      for (const packsInStock of [0, 1, 2, 4]) {
        const specialOrders = [rollsFor("2026-08-13", units)];
        const planned = flourForecast({ balanceGrams: packsInStock * PACK_GRAMS, units: 0, specialOrders });
        const forecast = { ...planned, plannedDeliveries: withoutBread(planned.plannedDeliveries) };
        const isMissing = missingToPick(forecast).length > 0;
        const packs = ingredientNeeds(forecast).map(({ packsToBuy }) => packsToBuy > 0);
        expect(packs, `${units} rolls with ${packsInStock} packs`).toEqual([isMissing]);
      }
    }
  });

  it("stops reserving for tonight once the ingredients were picked", () => {
    const specialOrders = [rollsFor("2026-08-13")];
    expect(flourNeed({ balanceGrams: 280_000, stage: "picked", specialOrders })).toMatchObject({
      bookedGrams: 0,
      bookedBy: [],
      minimumGrams: 35_000,
    });
  });

  it("asks nothing for a special order after the planned week", () => {
    const specialOrders = [rollsFor("2026-08-20", 9_000)];
    expect(flourNeed({ balanceGrams: 280_000, specialOrders })).toEqual(flourNeed({ balanceGrams: 280_000 }));
  });

  it("says when an ingredient is used by special orders alone", () => {
    const specialOrders = [rollsFor("2026-08-14")];
    const forecast = flourForecast({ balanceGrams: 0, units: 0, specialOrders });
    const [need] = ingredientNeeds({ ...forecast, plannedDeliveries: withoutBread(forecast.plannedDeliveries) });
    expect(need).toMatchObject({ pendingGrams: 35_000, bookedGrams: 35_000, minimumGrams: 0, packsToBuy: 2 });
    expect(need && isOnlyForSpecialOrders(need)).toBe(true);
  });

  it("stops asking once the purchase is on the way", () => {
    expect(flourNeed({ balanceGrams: 230_000 }).packsToBuy).toBe(2);
    expect(flourNeed({ balanceGrams: 230_000, arrivals: [{ on: "2026-08-14", packs: 2 }] })).toMatchObject({
      orderedGrams: 50_000,
      availableGrams: 280_000,
      missingGrams: 0,
      packsToBuy: 0,
    });
  });

  it("does not count the night of today twice after picking", () => {
    const before = flourNeed({ balanceGrams: 260_000 });
    const after = flourNeed({ balanceGrams: 260_000 - GRAMS_OF_A_DELIVERY, stage: "picked" });
    expect(after.nights).toEqual(before.nights.slice(1));
    expect(after.packsToBuy).toBe(before.packsToBuy);
    expect(after.spareGrams).toBe(before.spareGrams);
  });
});

describe("needWithBalance", () => {
  it("gives the need that a new count would give", () => {
    const arrivals = [{ on: "2026-08-14", packs: 1 }];
    const need = flourNeed({ balanceGrams: 230_000, arrivals });
    for (const balanceGrams of [0, 199_999, 254_950, 400_000]) {
      expect(needWithBalance(need, balanceGrams)).toEqual(flourNeed({ balanceGrams, arrivals }));
    }
  });
});

describe("shelfDays", () => {
  it.each([
    ["nothing", 0, 0],
    ["almost one night", 34_900, 0],
    ["three nights", 105_000, 3],
    ["almost the night of Saturday, which bakes for Sunday and Monday", 174_900, 3],
    ["the night of Saturday", 175_000, 5],
    ["every night of the week", 245_000, 7],
    ["the reserve too", 280_000, 8],
    ["two days more than the week", 315_000, 9],
  ])("with %s on the shelf", (_, balanceGrams, days) => {
    expect(shelfDays(flourNeed({ balanceGrams }))).toBe(days);
  });

  it("does not count what is on the way", () => {
    const arrivals = [{ on: WEDNESDAY, packs: 20 }];
    expect(shelfDays(flourNeed({ balanceGrams: 105_000, arrivals }))).toBe(3);
  });

  it("has no answer for an ingredient that the week does not use", () => {
    const forecast = flourForecast({ balanceGrams: 0 });
    const needs = ingredientNeeds({
      ...forecast,
      catalog: { ...catalog, ingredients: [flour, { ...flour, id: "rye" }] },
    });
    expect(needs.map(shelfDays)).toEqual([0, null]);
  });

  it("reaches the days that are needed exactly when nothing has to be bought", () => {
    for (const stage of ["open", "picked"] as const) {
      for (const packsOnTheWay of [0, 3]) {
        for (let balanceGrams = 100_000; balanceGrams <= 320_000; balanceGrams += 700) {
          const need = flourNeed({ balanceGrams, stage, arrivals: [{ on: WEDNESDAY, packs: packsOnTheWay }] });
          const days = shelfDays(needWithBalance(need, need.availableGrams)) ?? 0;
          const situation = `${stage}, ${balanceGrams} g and ${packsOnTheWay} packs`;
          expect(days >= neededDays(need), situation).toBe(need.packsToBuy === 0);
        }
      }
    }
  });
});

describe("suggestPurchases", () => {
  it("has nothing to suggest when the week is covered", () => {
    expect(flourPurchase({ balanceGrams: 280_000 })).toBeUndefined();
  });

  it.each([
    ["the night of Monday, across a Sunday", 175_000, "2026-08-17", "2026-08-14"],
    ["the night of Tuesday", 210_000, "2026-08-18", "2026-08-15"],
    ["only the reserve, after the last night", 245_000, "2026-08-19", "2026-08-17"],
  ])("gives the last day to buy for %s", (_, balanceGrams, neededOn, orderBy) => {
    expect(flourPurchase({ balanceGrams })).toMatchObject({ neededOn, orderBy, isDueToday: false, isLate: false });
  });

  it("is due today when tomorrow is too late", () => {
    const purchase = flourPurchase({ balanceGrams: 70_000 });
    expect(purchase).toMatchObject({ neededOn: "2026-08-14", orderBy: WEDNESDAY, isDueToday: true, isLate: false });
  });

  it("is late when it can no longer arrive before the night, and the last day is today", () => {
    const purchase = flourPurchase({ balanceGrams: 35_000 });
    expect(purchase).toMatchObject({ neededOn: "2026-08-13", orderBy: WEDNESDAY, isDueToday: true, isLate: true });
  });

  it("does not count December 25 and January 1 as days of the supplier", () => {
    const christmas = flourPurchase({ balanceGrams: 175_000, productionDate: "2026-12-21" });
    expect(christmas).toMatchObject({ neededOn: "2026-12-26", orderBy: "2026-12-23" });
    const newYear = flourPurchase({ balanceGrams: 175_000, productionDate: "2026-12-28" });
    expect(newYear).toMatchObject({ neededOn: "2027-01-02", orderBy: "2026-12-30" });
  });

  it.each([
    ["on the day of the night", "2026-08-13", "2026-08-14"],
    ["after the night", "2026-08-14", "2026-08-13"],
    ["before today, because it is late", "2026-08-11", "2026-08-14"],
  ])("counts a purchase that arrives %s", (_, on, neededOn) => {
    expect(flourPurchase({ balanceGrams: 35_000, arrivals: [{ on, packs: 2 }] })).toMatchObject({ neededOn });
  });

  it("makes one purchase for each supplier, for the earliest night, and puts the first deadline at the top", () => {
    const fromNeighbour = (need: IngredientNeed) => ({ ...need, ingredient: { ...flour, supplierId: "neighbour" } });
    const forTuesday = flourNeed({ balanceGrams: 210_000 });
    const forMonday = flourNeed({ balanceGrams: 175_000 });
    const forFriday = fromNeighbour(flourNeed({ balanceGrams: 70_000 }));
    const covered = flourNeed({ balanceGrams: 280_000 });
    const forecast = flourForecast({ balanceGrams: 0 });
    expect(suggestPurchases([covered, forTuesday, forMonday, forFriday], forecast)).toMatchObject([
      { supplier: { id: "neighbour" }, needs: [forFriday], neededOn: "2026-08-14", orderBy: "2026-08-13" },
      { supplier: { id: "mill" }, needs: [forTuesday, forMonday], neededOn: "2026-08-17", orderBy: "2026-08-14" },
    ]);
  });
});

describe("purchasesCausedBy", () => {
  it("keeps only the purchases that a change causes or increases", () => {
    const packsCaused = (gramsBefore: number, gramsAfter: number) =>
      purchasesCausedBy(
        flourForecast({ balanceGrams: gramsBefore }),
        flourForecast({ balanceGrams: gramsAfter }),
      ).flatMap(({ needs }) => needs.map(({ packsToBuy }) => packsToBuy));
    expect(packsCaused(280_000, 270_000)).toEqual([1]);
    expect(packsCaused(270_000, 240_000)).toEqual([2]);
    expect(packsCaused(270_000, 260_000)).toEqual([]);
    expect(packsCaused(240_000, 270_000)).toEqual([]);
  });
});

describe("what a purchase and the week cost", () => {
  const needing = (packsNeeded: number, packsAvailable: number): IngredientNeed => {
    const need = flourNeed({ balanceGrams: packsAvailable * PACK_GRAMS });
    return { ...need, nights: [], pendingGrams: packsNeeded * PACK_GRAMS, minimumGrams: 0 };
  };

  it("adds the price of the packs to buy", () => {
    const needs = [flourNeed({ balanceGrams: 230_000 }), flourNeed({ balanceGrams: 400_000 })];
    expect(purchaseCostCents(needs)).toBe(2 * 8_750);
  });

  it("does not let what is left of one ingredient pay for what is missing of another", () => {
    expect(weekValue([needing(4, 40), needing(4, 2)])).toEqual({ neededCents: 70_000, coveredCents: 52_500 });
  });

  it("covers the whole value when nothing is missing, counting what is on the way", () => {
    const covered = flourNeed({ balanceGrams: 230_000, arrivals: [{ on: "2026-08-14", packs: 2 }] });
    expect(weekValue([covered])).toEqual({ neededCents: 98_000, coveredCents: 98_000 });
  });

  it("never hides a small shortage by rounding to whole reais", () => {
    const { neededCents, coveredCents } = weekValue([flourNeed({ balanceGrams: 279_900 })]);
    expect(neededCents).toBe(98_000);
    expect(coveredCents).toBe(97_900);
  });
});

describe("firstToRunOut", () => {
  it("puts what has to be bought first, then what ends first, and unused ingredients last", () => {
    const named = (id: string, need: IngredientNeed): IngredientNeed => ({ ...need, ingredient: { ...flour, id } });
    const covered = [{ on: WEDNESDAY, packs: 20 }];
    const needs = [
      named("unused", { ...flourNeed({ balanceGrams: 0 }), nights: [], minimumGrams: 0, packsToBuy: 0 }),
      named("long", flourNeed({ balanceGrams: 400_000 })),
      named("short", flourNeed({ balanceGrams: 210_000 })),
      named("soon", flourNeed({ balanceGrams: 105_000, arrivals: covered })),
    ];
    expect(firstToRunOut(needs).map(({ ingredient }) => ingredient.id)).toEqual(["short", "soon", "long", "unused"]);
  });

  it("puts what a special order lacks on Friday before the flour that is short on Tuesday", () => {
    const flourForTuesday = flourNeed({ balanceGrams: 210_000 });
    const chicken = { ...flour, id: "chicken" };
    const nights = [{ productionDate: "2026-08-14", deliveryDays: 1, grams: 20_000 }];
    const onlyForTheParty = { ...flourNeed({ balanceGrams: 0 }), ingredient: chicken, nights, minimumGrams: 0 };
    expect(shelfDays(onlyForTheParty)).toBeNull();
    expect(firstToRunOut([flourForTuesday, onlyForTheParty])).toEqual([onlyForTheParty, flourForTuesday]);
  });
});

describe("lateArrivals", () => {
  const THURSDAY = "2026-08-13";
  const FRIDAY = "2026-08-14";
  const tonight = { productionDate: WEDNESDAY };
  const arriving = (on: IsoDate, balanceGrams = GRAMS_OF_A_DELIVERY, packs = 20) =>
    flourNeed({ balanceGrams, arrivals: [{ on, packs }] });

  it("names the first night that what was bought does not reach", () => {
    expect(lateArrivals([arriving(FRIDAY)], tonight)).toEqual([{ productionDate: THURSDAY, ingredients: [flour] }]);
    expect(lateArrivals([arriving(THURSDAY)], tonight)).toEqual([]);
  });

  it("leaves to the purchases what still has to be bought", () => {
    expect(lateArrivals([arriving(FRIDAY, GRAMS_OF_A_DELIVERY, 1)], tonight)).toEqual([]);
  });

  it("leaves tonight to the picking, which knows the exact amounts", () => {
    const enoughForTonight = { balanceGrams: 35_040, units: 1_001 };
    const need = (on: IsoDate) => flourNeed({ ...enoughForTonight, arrivals: [{ on, packs: 20 }] });
    expect(missingToPick(flourForecast(enoughForTonight))).toEqual([]);
    expect(lateArrivals([need(THURSDAY)], tonight)).toEqual([]);
    expect(lateArrivals([need(FRIDAY)], tonight)).toMatchObject([{ productionDate: THURSDAY }]);
  });

  it("puts together the ingredients of the same night, and the first night first", () => {
    const named = (id: string, need: IngredientNeed) => ({ ...need, ingredient: { ...flour, id } });
    const needs = [
      named("sugar", arriving("2026-08-17", 2 * GRAMS_OF_A_DELIVERY)),
      named("salt", arriving(FRIDAY)),
      named("yeast", arriving(FRIDAY)),
    ];
    expect(lateArrivals(needs, tonight)).toMatchObject([
      { productionDate: THURSDAY, ingredients: [{ id: "salt" }, { id: "yeast" }] },
      { productionDate: FRIDAY, ingredients: [{ id: "sugar" }] },
    ]);
  });
});

describe("missingToPick", () => {
  it("names an ingredient only when the stock does not cover the picking of the night", () => {
    expect(missingToPick(flourForecast({ balanceGrams: GRAMS_OF_A_DELIVERY }))).toEqual([]);
    expect(missingToPick(flourForecast({ balanceGrams: GRAMS_OF_A_DELIVERY - 1 }))).toMatchObject([{ id: "flour" }]);
  });

  it("ignores what is on the way, which cannot be picked yet", () => {
    const arrivals = [{ on: WEDNESDAY, packs: 100 }];
    expect(missingToPick(flourForecast({ balanceGrams: 0, arrivals }))).toMatchObject([{ id: "flour" }]);
  });

  it("has nothing to name once the ingredients were picked", () => {
    expect(missingToPick(flourForecast({ balanceGrams: 0, stage: "picked" }))).toEqual([]);
  });
});
