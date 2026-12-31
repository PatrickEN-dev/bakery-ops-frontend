import { describe, expect, it } from "vitest";
import { findAttention } from "./attention";
import { addDays, USUAL_WORK_DAYS } from "./calendar";
import type { Catalog } from "./catalog";
import type { DeliveryRecord } from "./history";
import { planDeliveriesAfterRun, type PlanAdjustment } from "./planning";
import type { BreadLoss, NightFloor } from "./night-floor";
import type { Plant } from "./plant";
import type { Order, ProductionRun } from "./production-run";
import type { OpenPurchase } from "./stock";
import { nightOn } from "./test-night";

const WEDNESDAY = "2026-08-12";
const ORDINARY_WEEK_GRAMS = 1_000_000;

const rollRecipe = { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: 35_000 }] };
const products = [
  {
    id: "roll",
    name: "Roll",
    kind: "bread" as const,
    bakedGrams: 50,
    salePriceCents: 58,
    orderStep: 10,
    recipe: rollRecipe,
  },
];
const ingredients = [
  {
    id: "flour",
    name: "Flour",
    supplierId: "mill",
    packKind: "sack" as const,
    packGrams: 25_000,
    packPriceCents: 8_750,
  },
];
const suppliers = [{ id: "mill", name: "Mill", leadDays: 2 }];
const customers = [
  { id: "market", name: "Market", shortName: "Market", segment: "supermarket" as const },
  { id: "school", name: "School", shortName: "School", segment: "institution" as const },
];

const order = (customerId: string, units: number): Order => ({
  customerId,
  productId: "roll",
  units,
  originalUnits: units,
});
const usualOrders = [order("market", 600), order("school", 400)];

const plant: Plant = {
  ovens: 2,
  changeMinutes: 8,
  ovenFrom: 1_200,
  ovenUntil: 1_680,
  carts: 40,
  mixingMinutes: 15,
  coldRoomCarts: 40,
  coolingRacks: 20,
  doughFrom: 480,
  shapedPerHour: 2_000,
  packedPerHour: 2_400,
  heatingMinutes: 40,
  packingMinutes: 30,
  loadingMinutes: 20,
  mixerGrams: 90_000,
  mixerFriction: 12,
  pickupAt: 1_860,
  routes: [],
  baking: {},
  shelfLifeDays: {},
  allergens: {},
};

type Situation = {
  catalog?: Pick<Catalog, "suppliers" | "products" | "ingredients">;
  sugarGrams?: number;
  productionDate?: string;
  orders?: Order[];
  night?: (night: { productionDate: string; deliveryDates: string[]; orders: Order[] }) => ProductionRun;
  flourGrams?: number;
  openPurchases?: OpenPurchase[];
  adjustments?: PlanAdjustment[];
  carts?: number;
  floor?: Partial<NightFloor>;
  clock?: string;
};

function attentionWhen({
  catalog = { suppliers, products, ingredients },
  sugarGrams = 0,
  productionDate = WEDNESDAY,
  orders = usualOrders,
  night = (open) => ({ ...open, stage: "open" }),
  flourGrams = ORDINARY_WEEK_GRAMS,
  openPurchases = [],
  adjustments = [],
  carts = plant.carts,
  floor = {},
  clock = `${productionDate}T12:00:00-03:00`,
}: Situation) {
  const history = Array.from({ length: 56 }, (_, index): DeliveryRecord => ({
    deliveryDate: addDays(productionDate, -index),
    productId: "roll",
    producedUnits: 1_000,
    unitCostCents: 15,
    salePriceCents: 58,
    sales: usualOrders.map(({ customerId, units }) => ({ customerId, dispatchedUnits: units, soldUnits: units })),
  }));
  return findAttention({
    catalog,
    customers,
    history,
    plant: { ...plant, carts },
    floor: {
      productionDate,
      carts: [],
      losses: [],
      stops: [],
      rooms: [],
      departures: [],
      signatures: [],
      cleaning: [],
      lateOrders: [],
      doughs: [],
      ...floor,
    },
    nights: [],
    upkeep: [],
    run: night({ ...nightOn(productionDate), orders }),
    workDays: USUAL_WORK_DAYS,
    plannedDeliveries: planDeliveriesAfterRun({
      run: nightOn(productionDate),
      workDays: USUAL_WORK_DAYS,
      products,
      history,
      adjustments,
      specialOrders: [],
    }),
    specialOrders: [],
    now: new Date(clock),
    stock: {
      balances: [
        { ingredientId: "flour", grams: flourGrams },
        { ingredientId: "sugar", grams: sugarGrams },
      ],
      openPurchases,
      receipts: [],
      movements: [],
      lots: [],
    },
  });
}

const flourOnTheWay = (packs: number, expectedOn = "2026-08-13"): OpenPurchase => ({
  id: "purchase-1",
  supplierId: "mill",
  placedAt: "2026-08-11T12:00:00Z",
  expectedOn,
  isRest: false,
  items: [{ ingredientId: "flour", packs, packPriceCents: 8_750 }],
});

const closedWith =
  (market: number, school: number, extraCents = 0) =>
  (open: { productionDate: string; deliveryDates: string[]; orders: Order[] }) => ({
    ...open,
    stage: "dispatched" as const,
    picked: [],
    recipes: [],
    produced: [{ productId: "roll", units: market + school, unitCostCents: 15 }],
    pickedCostCents: 10_000 + extraCents,
    extraUse: extraCents === 0 ? [] : [{ ingredientId: "flour", grams: 1_000, costCents: extraCents }],
    dispatched: [
      { customerId: "market", productId: "roll", units: market },
      { customerId: "school", productId: "roll", units: school },
    ],
  });

const working = (open: { productionDate: string; deliveryDates: string[]; orders: Order[] }): ProductionRun => ({
  ...open,
  stage: "picked",
  picked: [],
  recipes: [{ productId: "roll", recipe: rollRecipe }],
});

describe("findAttention", () => {
  it("has nothing to say about an ordinary night", () => {
    expect(attentionWhen({})).toEqual([]);
    expect(attentionWhen({ night: closedWith(600, 400) })).toEqual([]);
  });

  it("names the customers that got less than they ordered, only after the night is closed", () => {
    expect(attentionWhen({ night: closedWith(600, 370) })).toEqual([
      { kind: "short-delivery", deliveries: [{ customerId: "school", missing: [{ productId: "roll", units: 30 }] }] },
    ]);
  });

  it("says that the racks are not enough while the night can still change", () => {
    expect(attentionWhen({ carts: 2 })).toMatchObject([{ kind: "missing-carts", missing: 1, used: 3 }]);
    expect(attentionWhen({ carts: 2, night: closedWith(600, 400) })).toEqual([]);
  });

  it("asks for the cold room until a good temperature is written", () => {
    const warm = { room: "cold-room" as const, celsius: 8, at: "2026-08-12T11:00:00-03:00" };
    const good = { room: "cold-room" as const, celsius: 4, at: "2026-08-12T11:30:00-03:00" };
    expect(attentionWhen({ night: working, floor: { rooms: [warm] } })).toEqual([{ kind: "cold-room", reading: warm }]);
    expect(attentionWhen({ night: working, floor: { rooms: [warm, good] } })).toEqual([]);
  });

  it("names the route that will be late, with the rack that holds it", () => {
    const at = "2026-08-13T04:00:00-03:00";
    const readings = [
      { step: "dough" as const, celsius: 23, at },
      { step: "baked" as const, celsius: 97, at },
    ];
    const floor = { carts: [{ cartNumber: 1, readings }] };
    expect(attentionWhen({ night: working, floor, clock: "2026-08-12T12:00:00-03:00" })).toEqual([]);
    expect(attentionWhen({ night: working, floor, clock: "2026-08-13T06:00:00-03:00" })).toMatchObject([
      { kind: "route-late", route: { id: "pickup" }, cart: { number: 2 }, stoppedMinutes: 0 },
    ]);
  });

  it("names the ingredients used above the recipes from 2% of what was made, after what a customer did not get", () => {
    expect(attentionWhen({ night: closedWith(600, 400, 199) })).toEqual([]);
    expect(attentionWhen({ night: closedWith(600, 370, 200) })).toMatchObject([
      { kind: "short-delivery" },
      { kind: "above-recipe", difference: { costliest: { ingredientId: "flour" }, costCents: 200 } },
    ]);
  });

  it("warns about stock that does not last the week, unless the night itself cannot start", () => {
    expect(attentionWhen({ flourGrams: 100_000 })).toMatchObject([
      { kind: "short-stock", purchases: [{ needs: [{ ingredient: { id: "flour" } }] }] },
    ]);
    expect(attentionWhen({ flourGrams: 30_000 })).toEqual([]);
  });

  it("follows blocked bread until somebody decides, with its lot", () => {
    const loss: BreadLoss = {
      id: "loss",
      productId: "roll",
      units: 400,
      cause: "suspect",
      destination: "held",
      cartNumber: 1,
    };
    const lot = { kind: "blocked-bread", lot: "1208-01", loss };
    expect(attentionWhen({ floor: { losses: [loss] }, night: closedWith(600, 400) })).toMatchObject([lot]);
    const decided: BreadLoss = { ...loss, decision: { outcome: "released", at: "2026-08-14T12:00:00Z" } };
    expect(attentionWhen({ floor: { losses: [decided] }, night: closedWith(600, 400) })).toEqual([]);
  });

  it("keeps warning when what was bought arrives after the night that needs it", () => {
    const openPurchases = [flourOnTheWay(20, "2026-08-14")];
    expect(attentionWhen({ flourGrams: 50_000, openPurchases })).toMatchObject([
      { kind: "late-arrival", productionDate: "2026-08-13", ingredients: [{ id: "flour" }] },
    ]);
    expect(attentionWhen({ flourGrams: 30_000, openPurchases })).toEqual([]);
  });

  it("still warns about another ingredient when the night cannot start", () => {
    const recipe = {
      yieldUnits: 1_000,
      waterGrams: 0,
      items: [
        { ingredientId: "flour", grams: 35_000 },
        { ingredientId: "sugar", grams: 1_000 },
      ],
    };
    const catalog = {
      suppliers,
      products: products.map((product) => ({ ...product, recipe })),
      ingredients: ingredients.flatMap((flour) => [flour, { ...flour, id: "sugar", name: "Sugar" }]),
    };
    expect(attentionWhen({ catalog, flourGrams: 30_000, sugarGrams: 3_000 })).toMatchObject([
      { kind: "short-stock", purchases: [{ needs: [{ ingredient: { id: "sugar" } }] }] },
    ]);
  });

  it("tells which holiday explains the unusual orders of a night", () => {
    const orders = [order("market", 2_000), order("school", 100)];
    expect(attentionWhen({ orders })).toMatchObject([{ kind: "unusual-orders", holiday: undefined }]);
    expect(attentionWhen({ orders, productionDate: "2026-09-05" })).toContainEqual(
      expect.objectContaining({ kind: "unusual-orders", holiday: "2026-09-07" }),
    );
  });

  it("does not blame the holiday for an order that somebody changed", () => {
    const orders = [{ ...order("market", 9_000), originalUnits: 1_200 }, order("school", 100)];
    expect(attentionWhen({ orders, productionDate: "2026-09-05" })).toContainEqual(
      expect.objectContaining({ kind: "unusual-orders", holiday: undefined }),
    );
  });

  it("points out unusual orders while they can still change", () => {
    const orders = [order("market", 600), order("school", 500)];
    expect(attentionWhen({ orders })).toMatchObject([
      { kind: "unusual-orders", orders: [{ customerId: "school", units: 500, usualUnits: 400 }] },
    ]);
    const picked = { stage: "picked" as const, picked: [], recipes: [] };
    expect(attentionWhen({ orders, night: (open) => ({ ...open, ...picked }) })).toEqual([]);
  });

  it("asks to check the plan of a holiday as soon as it enters the week, until it is confirmed", () => {
    const holiday = { kind: "special-day", occasion: "holiday", deliveryDate: "2026-09-07" };
    expect(attentionWhen({ productionDate: "2026-08-28" })).toEqual([]);
    expect(attentionWhen({ productionDate: "2026-08-31" })).toMatchObject([
      { ...holiday, productionDate: "2026-09-05", quantities: [{ productId: "roll", units: 1_000 }] },
    ]);
    expect(attentionWhen({ productionDate: "2026-09-04" })).toMatchObject([holiday]);
    const adjustments = [{ deliveryDate: "2026-09-07", productId: "roll", units: 1_000 }];
    expect(attentionWhen({ productionDate: "2026-09-04", adjustments })).toEqual([]);
  });

  it("asks to check the plan of a payday only on the night before it is baked", () => {
    expect(attentionWhen({ productionDate: "2026-08-03" })).toEqual([]);
    expect(attentionWhen({ productionDate: "2026-08-04" })).toMatchObject([
      { kind: "special-day", occasion: "payday", deliveryDate: "2026-08-06" },
    ]);
  });

  it("shows a holiday before a payday, because there is still time to buy for it", () => {
    const thursday = { productionDate: "2026-09-03" };
    expect(attentionWhen(thursday)).toMatchObject([{ occasion: "holiday", deliveryDate: "2026-09-07" }]);
    const adjustments = [{ deliveryDate: "2026-09-07", productId: "roll", units: 1_000 }];
    expect(attentionWhen({ ...thursday, adjustments })).toMatchObject([
      { occasion: "payday", deliveryDate: "2026-09-05" },
    ]);
  });

  it("tells the first deadline of what has to be bought, and says nothing once it is on the way", () => {
    expect(attentionWhen({ flourGrams: 175_000 })).toMatchObject([
      { kind: "short-stock", mostUrgent: { orderBy: "2026-08-14", isDueToday: false } },
    ]);
    expect(attentionWhen({ flourGrams: 70_000 })).toMatchObject([
      { kind: "short-stock", mostUrgent: { orderBy: WEDNESDAY, isDueToday: true } },
    ]);
    expect(attentionWhen({ flourGrams: 175_000, openPurchases: [flourOnTheWay(5)] })).toEqual([]);
  });
});
