import type { ProductKind } from "./catalog";
import type { ClosedRun } from "./night-path";
import type { Plant } from "./plant";
import type { CustomerQuantity } from "./production-run";

export const PLANT_WITH_ONE_OVEN: Plant = {
  ovens: 1,
  changeMinutes: 10,
  ovenFrom: 1_320,
  ovenUntil: 1_680,
  carts: 10,
  warmUpMinutes: 90,
  coolingMinutes: 60,
  packingMinutes: 30,
  loadingMinutes: 20,
  mixerGrams: 90_000,
  mixerFriction: 12,
  pickupAt: 1_860,
  routes: [{ id: "early", leavesAt: 1_710, customerIds: ["market", "school"] }],
  baking: { roll: { unitsPerCart: 300, minutes: 20, celsius: 200, restsInTheCold: true } },
  shelfLifeDays: {},
  allergens: {},
};

const recipe = { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: 35_000 }] };

export const ROLL_AND_CROQUETTE = [productOf("roll", "bread"), productOf("croquette", "savory")];

export const ORDERED = [
  { customerId: "market", productId: "roll", units: 400 },
  { customerId: "school", productId: "roll", units: 200 },
  { customerId: "school", productId: "croquette", units: 50 },
];

export function closedRun(productionDate: string, dispatched: CustomerQuantity[] = ORDERED): ClosedRun {
  return {
    productionDate,
    stage: "dispatched",
    orders: ordersFor(dispatched),
    picked: [],
    recipes: ROLL_AND_CROQUETTE.map(({ id: productId }) => ({ productId, recipe })),
    produced: [
      { productId: "roll", units: 600, unitCostCents: 15 },
      { productId: "croquette", units: 50, unitCostCents: 40 },
    ],
    pickedCostCents: 0,
    extraUse: [],
    dispatched,
  };
}

export function ordersFor(dispatched: readonly CustomerQuantity[]) {
  return ORDERED.filter(({ customerId, productId }) =>
    dispatched.some((line) => line.customerId === customerId && line.productId === productId),
  ).map((line) => ({ ...line, originalUnits: line.units }));
}

function productOf(id: string, kind: ProductKind) {
  return { id, name: id, kind, bakedGrams: 50, salePriceCents: 58, orderStep: 10, recipe };
}
