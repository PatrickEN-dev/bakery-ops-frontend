import { describe, expect, it } from "vitest";
import type { Departure, NightStop, StopCause } from "./night-floor";
import { aboveRecipes, completeOrders, nightsIn, stopsByCause } from "./night-results";
import type { PastNight } from "./past-night";
import { PICKUP, type Plant } from "./plant";
import type { CustomerQuantity, IngredientUse } from "./production-run";
import { wholeShareOf } from "./share";
import { floorWith, oneOven } from "./test-plant";
import { nightOn } from "./test-night";

const TUESDAY = "2026-08-11";
const WEDNESDAY = "2026-08-12";
const HALF_PAST_FOUR = (24 + 4) * 60 + 30;

const plant: Plant = {
  ...oneOven,
  pickupAt: HALF_PAST_FOUR + 120,
  routes: [
    { id: "far", leavesAt: HALF_PAST_FOUR + 60, customerIds: ["moon"] },
    { id: "near", leavesAt: HALF_PAST_FOUR, customerIds: ["market", "school"] },
  ],
};

type Night = {
  productionDate?: string;
  ordered?: CustomerQuantity[];
  dispatched?: CustomerQuantity[];
  departures?: Departure[];
  extraUse?: IngredientUse[];
};

const line = (customerId: string, units: number, productId = "roll"): CustomerQuantity => ({
  customerId,
  productId,
  units,
});

const use = (ingredientId: string, grams: number, costCents: number): IngredientUse => ({
  ingredientId,
  grams,
  costCents,
});

function night({
  productionDate = TUESDAY,
  ordered = [],
  dispatched = ordered,
  departures = [],
  extraUse = [],
}: Night): PastNight {
  return {
    run: {
      ...nightOn(productionDate),
      stage: "dispatched",
      orders: ordered.map((order) => ({ ...order, originalUnits: order.units })),
      picked: [{ ingredientId: "flour", grams: 100_000, packGrams: 1_000, packPriceCents: 400 }],
      recipes: [],
      produced: [],
      pickedCostCents: 40_000,
      extraUse,
      dispatched,
    },
    floor: { ...floorWith({}), productionDate, departures },
    plant,
    specialOrders: [],
  };
}

describe("the closed nights of a period", () => {
  it("are the ones that were worked on its days", () => {
    const nights = ["2026-08-04", "2026-08-05", TUESDAY, "2026-08-12"].map((productionDate) =>
      night({ productionDate }),
    );
    expect(nightsIn(nights, { lastDate: TUESDAY, days: 7 }).map(({ run }) => run.productionDate)).toEqual([
      "2026-08-05",
      TUESDAY,
    ]);
  });
});

describe("what was used above the recipes", () => {
  it("adds the nights and the ingredients, the costliest first, and leaves out the right nights", () => {
    const above = aboveRecipes([
      night({}),
      night({ productionDate: "2026-08-06", extraUse: [use("flour", 5_000, 2_000), use("salt", -100, -20)] }),
      night({ productionDate: "2026-08-07", extraUse: [use("flour", 2_000, 800), use("yeast", 3_000, 6_000)] }),
    ]);
    expect(above.costCents).toBe(8_800);
    expect(above.nights.map(({ productionDate, yieldRate }) => [productionDate, yieldRate])).toEqual([
      ["2026-08-07", 0.95],
      ["2026-08-06", 0.951],
    ]);
    expect(above.ingredients).toEqual([use("yeast", 3_000, 6_000), use("flour", 7_000, 2_800)]);
  });

  it("is nothing when every night followed the recipes, or was only cents away from them", () => {
    const almostRight = night({ extraUse: [use("salt", 200, 40)] });
    expect(aboveRecipes([night({}), almostRight])).toEqual({ costCents: 0, nights: [], ingredients: [] });
  });
});

describe("the stops of the oven", () => {
  it("adds the minutes of each reason, the longest first, and leaves out a stop that nobody closed", () => {
    const stop = (cause: StopCause, minutes: number | null): NightStop => ({
      id: cause,
      area: "oven",
      oven: null,
      cause,
      startedAt: "",
      minutes,
    });
    expect(
      stopsByCause([stop("power", 20), stop("no-dough", 15), stop("no-dough", 30), stop("equipment", null)]),
    ).toEqual([
      { cause: "no-dough", times: 2, minutes: 45 },
      { cause: "power", times: 1, minutes: 20 },
    ]);
    expect(stopsByCause([])).toEqual([]);
  });
});

describe("complete orders", () => {
  it("counts one order for each customer of a night, complete only when no product was missing", () => {
    const { orders, complete, routes } = completeOrders(
      [
        night({
          ordered: [line("market", 100), line("market", 20, "bun"), line("school", 50), line("moon", 0)],
          dispatched: [line("market", 100), line("market", 19, "bun"), line("school", 60)],
        }),
        night({ ordered: [line("market", 100), line("party", 30)] }),
      ],
      WEDNESDAY,
    );
    expect([orders, complete]).toEqual([4, 3]);
    expect(routes.map(({ route, ...own }) => [route.id, own.orders, own.complete])).toEqual([
      ["near", 3, 2],
      [PICKUP, 1, 1],
    ]);
  });

  it("compares the hour that was written with the hour of the route, and only when it was written", () => {
    const leaving = (at: string) => night({ ordered: [line("school", 50)], departures: [{ ...truck, at }] });
    const truck = { routeId: "near", deliveryDate: "2026-08-12", driver: "Ana" };
    const { departures, onTime, notRecorded } = completeOrders(
      [
        leaving("2026-08-12T07:45:40Z"),
        leaving("2026-08-12T07:46:00Z"),
        leaving("2026-08-12T02:50:00Z"),
        night({ ordered: [line("school", 50)] }),
      ],
      WEDNESDAY,
    );
    expect([departures, onTime, notRecorded]).toEqual([3, 2, 1]);
  });

  it("answers with nothing when no night was closed", () => {
    expect(completeOrders([], WEDNESDAY)).toEqual({
      orders: 0,
      complete: 0,
      departures: 0,
      onTime: 0,
      notRecorded: 0,
      followed: 0,
      completeOnTime: 0,
      routes: [],
    });
  });

  it("never rounds a missing order up to all of them", () => {
    expect(wholeShareOf(199, 200)).toBe(0.99);
    expect(wholeShareOf(29, 100)).toBe(0.29);
    expect(wholeShareOf(0, 0)).toBe(0);
  });
});
