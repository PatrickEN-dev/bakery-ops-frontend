import { describe, expect, it } from "vitest";
import type { Customer, Ingredient, Product } from "./catalog";
import type { DeliveryRecord } from "./history";
import {
  averageSalesByWeekday,
  ingredientSpending,
  salesByCustomer,
  salesByDay,
  salesByProduct,
  salesBySegment,
  summarizeEarnings,
  trendBetween,
  weekdayContrast,
} from "./sales";

const MONDAY = "2026-08-10";
const TUESDAY = "2026-08-11";

const customers: Customer[] = [
  { id: "market", name: "Market", shortName: "Market", segment: "supermarket" },
  { id: "corner", name: "Corner", shortName: "Corner", segment: "supermarket" },
  { id: "school", name: "School", shortName: "School", segment: "institution" },
];

const records: DeliveryRecord[] = [
  {
    deliveryDate: MONDAY,
    productId: "roll",
    producedUnits: 110,
    unitCostCents: 20,
    salePriceCents: 50,
    sales: [
      { customerId: "market", dispatchedUnits: 60, soldUnits: 50 },
      { customerId: "school", dispatchedUnits: 40, soldUnits: 40 },
    ],
  },
  {
    deliveryDate: TUESDAY,
    productId: "roll",
    producedUnits: 50,
    unitCostCents: 20,
    salePriceCents: 60,
    sales: [{ customerId: "corner", dispatchedUnits: 50, soldUnits: 50 }],
  },
];

const flour: Ingredient = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 1_000,
  packPriceCents: 400,
};
const salt: Ingredient = { ...flour, id: "salt", name: "Salt", packPriceCents: 100 };
const roll: Product = {
  id: "roll",
  name: "Roll",
  bakedGrams: 50,
  salePriceCents: 60,
  orderStep: 10,
  recipe: {
    yieldUnits: 10,
    waterGrams: 0,
    items: [
      { ingredientId: "salt", grams: 100 },
      { ingredientId: "flour", grams: 1_000 },
    ],
  },
};

describe("sales", () => {
  it("values what was sold at the price of its day and charges everything that was baked", () => {
    expect(summarizeEarnings(records)).toEqual({
      salesCents: 90 * 50 + 50 * 60,
      ingredientsCents: 160 * 20,
      leftCents: 7_500 - 3_200,
    });
  });

  it("has one entry for every day of the period, also for days without deliveries", () => {
    expect(salesByDay(records, { lastDate: TUESDAY, days: 3 })).toEqual([
      { deliveryDate: "2026-08-09", salesCents: 0 },
      { deliveryDate: MONDAY, salesCents: 4_500 },
      { deliveryDate: TUESDAY, salesCents: 3_000 },
    ]);
  });

  it("splits the sales by kind of customer, the largest first, without losing a cent", () => {
    const schoolBuysMost: DeliveryRecord = {
      deliveryDate: MONDAY,
      productId: "roll",
      producedUnits: 100,
      unitCostCents: 20,
      salePriceCents: 50,
      sales: [
        { customerId: "school", dispatchedUnits: 40, soldUnits: 40 },
        { customerId: "market", dispatchedUnits: 30, soldUnits: 30 },
        { customerId: "corner", dispatchedUnits: 30, soldUnits: 30 },
      ],
    };
    expect(salesBySegment([schoolBuysMost], customers)).toEqual([
      { segment: "supermarket", salesCents: 3_000, share: 0.6 },
      { segment: "institution", salesCents: 2_000, share: 0.4 },
    ]);
  });

  it("ranks the products by the money they brought in, not by the units", () => {
    const bun = { ...records[0], productId: "bun", salePriceCents: 10 };
    expect(
      salesByProduct([
        {
          ...bun,
          deliveryDate: MONDAY,
          producedUnits: 500,
          unitCostCents: 2,
          sales: [{ customerId: "market", dispatchedUnits: 500, soldUnits: 250 }],
        },
        ...records,
      ]),
    ).toEqual([
      { productId: "roll", units: 140, salesCents: 7_500, share: 0.75 },
      { productId: "bun", units: 250, salesCents: 2_500, share: 0.25 },
    ]);
  });

  it("ranks the customers, also the ones that bought nothing", () => {
    const newcomer: Customer = { id: "new", name: "New", shortName: "New", segment: "restaurant" };
    expect(salesByCustomer(records, [newcomer, ...customers])).toEqual([
      { customerId: "corner", salesCents: 3_000, share: 0.4 },
      { customerId: "market", salesCents: 2_500, share: 2_500 / 7_500 },
      { customerId: "school", salesCents: 2_000, share: 2_000 / 7_500 },
      { customerId: "new", salesCents: 0, share: 0 },
    ]);
  });

  it("orders the ingredients by what was spent on them", () => {
    expect(ingredientSpending(records, { products: [roll], ingredients: [salt, flour] })).toEqual([
      { ingredientId: "flour", costCents: 6_400 },
      { ingredientId: "salt", costCents: 160 },
    ]);
  });

  it("answers with zeros for a period without records", () => {
    expect(summarizeEarnings([])).toEqual({ salesCents: 0, ingredientsCents: 0, leftCents: 0 });
    expect(salesBySegment([], customers).every(({ share }) => share === 0)).toBe(true);
    expect(salesByProduct([])).toEqual([]);
    expect(salesByCustomer([], customers).every(({ share }) => share === 0)).toBe(true);
  });

  it("calls a change under one percent level and compares with nothing when there is no past", () => {
    expect(trendBetween(1_000, 1_005)?.direction).toBe("level");
    expect(trendBetween(1_000, 1_100)).toEqual({ direction: "up", rate: 0.1 });
    expect(trendBetween(1_000, 900)?.direction).toBe("down");
    expect(trendBetween(0, 900)).toBeNull();
  });
});

describe("sales by weekday", () => {
  const days = [
    { deliveryDate: "2026-09-07", salesCents: 90_000 },
    { deliveryDate: "2026-09-14", salesCents: 10_000 },
    { deliveryDate: "2026-09-21", salesCents: 20_000 },
    { deliveryDate: "2026-09-19", salesCents: 30_000 },
  ] as const;

  it("averages the days of each weekday from Monday on and leaves holidays out", () => {
    const weekdays = averageSalesByWeekday(days);
    expect(weekdays.map(({ weekday }) => weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekdays[0]).toEqual({ weekday: 1, averageCents: 15_000 });
    expect(weekdays[5]).toEqual({ weekday: 6, averageCents: 30_000 });
    expect(weekdays[1]?.averageCents).toBe(0);
  });

  it("compares the strongest with the weakest weekday that has sales", () => {
    const contrast = weekdayContrast(averageSalesByWeekday(days));
    expect(contrast).toMatchObject({ strongest: { weekday: 6 }, weakest: { weekday: 1 }, rate: 1 });
    expect(weekdayContrast(averageSalesByWeekday([]))).toBeNull();
    expect(weekdayContrast([{ weekday: 1, averageCents: 100 }])).toBeNull();
  });
});
