import { coveredDeliveries, type IsoDate } from "./calendar";
import type { ProductKind } from "./catalog";
import type { ClosedRun } from "./night-path";
import type { CustomerQuantity, NightDates } from "./production-run";
import { oneOven, rollBaking } from "./test-plant";

export const PLANT_WITH_TWO_STOPS = {
  ...oneOven,
  routes: [{ id: "early", leavesAt: 1_710, customerIds: ["market", "school"] }],
  baking: { roll: { ...rollBaking, unitsPerCart: 300 } },
};

const recipe = { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: 35_000 }] };

export const ROLL_AND_CROQUETTE = [productOf("roll", "bread"), productOf("croquette", "savory")];

export const ORDERED = [
  { customerId: "market", productId: "roll", units: 400 },
  { customerId: "school", productId: "roll", units: 200 },
  { customerId: "school", productId: "croquette", units: 50 },
];

export function nightOn(productionDate: IsoDate): NightDates {
  return { productionDate, deliveryDates: coveredDeliveries(productionDate) };
}

export function closedRun(productionDate: string, dispatched: CustomerQuantity[] = ORDERED): ClosedRun {
  return {
    ...nightOn(productionDate),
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
