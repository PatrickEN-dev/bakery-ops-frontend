import { describe, expect, it } from "vitest";
import { addDays, USUAL_WORK_DAYS, type IsoDate } from "./calendar";
import type { ProductKind } from "./catalog";
import type { ProductionRun } from "./production-run";
import type { SpecialOrder } from "./special-order";
import { forecastWith, supplyOf, type PlannedForecast } from "./supply";
import { nightOn } from "./test-night";

const WEDNESDAY = "2026-08-12";
const PACK_GRAMS = 20_000;

const ingredient = (id: string, supplierId: string) => ({
  id,
  name: id,
  supplierId,
  packKind: "box" as const,
  packGrams: PACK_GRAMS,
  packPriceCents: 36_000,
});
const product = (id: string, kind: ProductKind, ingredientId: string) => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents: 110,
  orderStep: 50,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [{ ingredientId, grams: 2_000 }] },
});
const catalog = {
  suppliers: [
    { id: "butcher", name: "Butcher", leadDays: 1 },
    { id: "mill", name: "Mill", leadDays: 2 },
  ],
  ingredients: [ingredient("chicken", "butcher"), ingredient("flour", "mill")],
  products: [product("coxinha", "savory", "chicken"), product("roll", "bread", "flour")],
};

const snacks: SpecialOrder = {
  id: "snacks",
  customerName: "Snacks",
  deliveryDate: "2026-08-15",
  items: [{ productId: "coxinha", units: 1_000 }],
};

type Situation = {
  specialOrders?: SpecialOrder[];
  chickenGrams?: number;
  arrivals?: { on: IsoDate; packs: number }[];
  night?: (open: Pick<ProductionRun, "productionDate" | "deliveryDates" | "orders">) => ProductionRun;
};

function forecastWhen({
  specialOrders = [snacks],
  chickenGrams = 0,
  arrivals = [],
  night = (open) => ({ ...open, stage: "open" }),
}: Situation): PlannedForecast {
  return {
    history: [],
    planAdjustments: [],
    catalog,
    run: night({ ...nightOn(WEDNESDAY), orders: [] }),
    workDays: USUAL_WORK_DAYS,
    plannedDeliveries: [
      { deliveryDate: "2026-08-14", productionDate: "2026-08-13", quantities: [] },
      { deliveryDate: "2026-08-15", productionDate: "2026-08-14", quantities: [] },
      { deliveryDate: "2026-08-16", productionDate: "2026-08-15", quantities: [] },
      { deliveryDate: "2026-08-17", productionDate: "2026-08-15", quantities: [] },
    ],
    specialOrders,
    stock: {
      balances: [{ ingredientId: "chicken", grams: chickenGrams }],
      openPurchases: arrivals.map(({ on, packs }) => ({
        id: `purchase-${on}`,
        supplierId: "butcher",
        placedAt: "2026-08-12T10:00:00Z",
        expectedOn: on,
        isRest: false,
        items: [{ ingredientId: "chicken", packs, packPriceCents: 36_000 }],
      })),
      receipts: [],
      movements: [],
      lots: [],
    },
  };
}

describe("supplyOf", () => {
  it("has everything when the shelf covers the nights until the one of the order", () => {
    const afterwards = { ...snacks, id: "afterwards", deliveryDate: "2026-08-17" };
    const forecast = forecastWhen({ chickenGrams: 20_000, specialOrders: [snacks, afterwards] });
    expect(supplyOf(snacks, forecast)).toEqual({ kind: "in-stock" });
    expect(supplyOf(afterwards, forecast)).toMatchObject({ kind: "to-buy" });
  });

  it("asks for a purchase, with the packs and the last day to order", () => {
    expect(supplyOf(snacks, forecastWhen({}))).toMatchObject({
      kind: "to-buy",
      purchases: [
        {
          supplier: { id: "butcher" },
          needs: [{ ingredient: { id: "chicken" }, packsToBuy: 1 }],
          neededOn: "2026-08-14",
          orderBy: "2026-08-13",
          isLate: false,
        },
      ],
    });
  });

  it("names the day of the last arrival that it needs", () => {
    const arrivals = [
      { on: "2026-08-14", packs: 1 },
      { on: "2026-08-13", packs: 1 },
    ];
    expect(supplyOf(snacks, forecastWhen({ arrivals }))).toMatchObject({
      kind: "on-the-way",
      ingredients: [{ id: "chicken" }],
      on: "2026-08-13",
      isLate: false,
    });
    const larger = { ...snacks, items: [{ productId: "coxinha", units: 1_500 }] };
    expect(supplyOf(larger, forecastWhen({ arrivals, specialOrders: [larger] }))).toMatchObject({ on: "2026-08-14" });
  });

  it("warns when what is on the way arrives after the night", () => {
    expect(supplyOf(snacks, forecastWhen({ arrivals: [{ on: "2026-08-15", packs: 1 }] }))).toMatchObject({
      kind: "on-the-way",
      on: "2026-08-15",
      isLate: true,
    });
  });

  it("waits for the week of the delivery before it asks for anything", () => {
    const nextWeek = { ...snacks, deliveryDate: "2026-08-20" };
    expect(supplyOf(nextWeek, forecastWhen({ specialOrders: [nextWeek] }))).toEqual({
      kind: "later",
      from: "2026-08-13",
    });
  });

  it("follows an order of the night until it leaves", () => {
    const tonight = { ...snacks, deliveryDate: "2026-08-13" };
    const picked = forecastWhen({
      specialOrders: [tonight],
      night: (open) => ({ ...open, stage: "picked", picked: [], recipes: [] }),
    });
    expect(supplyOf(tonight, picked)).toEqual({ kind: "in-production" });
    const shippedWith = (units: number) =>
      forecastWhen({
        specialOrders: [tonight],
        night: (open) => ({
          ...open,
          stage: "dispatched",
          picked: [],
          recipes: [],
          produced: [],
          pickedCostCents: 0,
          extraUse: [],
          dispatched: [
            { customerId: "snacks", productId: "coxinha", units },
            { customerId: "market", productId: "coxinha", units: 80 },
          ],
        }),
      });
    expect(supplyOf(tonight, shippedWith(1_000))).toEqual({ kind: "shipped", missing: [] });
    expect(supplyOf(tonight, shippedWith(980))).toEqual({
      kind: "shipped",
      missing: [{ productId: "coxinha", units: 20 }],
    });
  });
});

describe("forecastWith", () => {
  it("counts an order that is not saved yet, on the night that makes it", () => {
    const forecast = forecastWhen({ specialOrders: [], chickenGrams: 10_000 });
    const tonight = { ...snacks, deliveryDate: "2026-08-13" };
    expect(supplyOf(tonight, forecastWith(tonight, forecast))).toMatchObject({ kind: "to-buy" });
    const smaller = { ...tonight, items: [{ productId: "coxinha", units: 500 }] };
    const afterwards = forecastWith(smaller, forecastWith(tonight, forecast));
    expect(afterwards.specialOrders).toEqual([smaller]);
    expect(supplyOf(smaller, afterwards)).toEqual({ kind: "in-stock" });
  });

  it("takes the usual order of the customer out of the plan when the new one replaces it", () => {
    const rolls = (isReplaced: boolean): SpecialOrder => ({
      ...snacks,
      items: [{ productId: "roll", units: 500 }],
      usualOrder: { customerId: "hotel", isReplaced },
    });
    const history = Array.from({ length: 49 }, (_, index) => ({
      deliveryDate: addDays(WEDNESDAY, -index),
      productId: "roll",
      producedUnits: 100,
      unitCostCents: 15,
      salePriceCents: 58,
      sales: [{ customerId: "hotel", dispatchedUnits: 100, soldUnits: 100 }],
    }));
    const plannedForSaturday = (order: SpecialOrder) =>
      forecastWith(order, { ...forecastWhen({ specialOrders: [] }), history })
        .plannedDeliveries.filter(({ deliveryDate }) => deliveryDate === order.deliveryDate)
        .flatMap(({ quantities }) => quantities.map(({ units }) => units));
    expect(plannedForSaturday(rolls(false))).toEqual([100]);
    expect(plannedForSaturday(rolls(true))).toEqual([0]);
  });
});
