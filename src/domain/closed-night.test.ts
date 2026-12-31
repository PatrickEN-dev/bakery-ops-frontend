import { expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { Customer, Product } from "./catalog";
import { closeNight } from "./closed-night";
import type { SpecialOrder } from "./special-order";
import { nightOn } from "./test-night";

const SATURDAY = "2026-08-15";
const roll: Product = {
  id: "roll",
  name: "Roll",
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};
const hotel: Customer = { id: "hotel", name: "Hotel", shortName: "Hotel", segment: "hospitality" };
const usualRolls = ["2026-08-09", "2026-08-10"].map((deliveryDate) => ({
  deliveryDate,
  productId: "roll",
  producedUnits: 40,
  unitCostCents: 15,
  salePriceCents: 58,
  sales: [{ customerId: "hotel", dispatchedUnits: 40, soldUnits: 40 }],
}));
const instead: SpecialOrder = {
  id: "instead",
  customerName: "Hotel",
  deliveryDate: "2026-08-16",
  items: [{ productId: "roll", units: 500 }],
  usualOrder: { customerId: "hotel", isReplaced: true },
};

it("gives each day of a double night its own part when one of them was ordered ahead", () => {
  const { deliveries } = closeNight({
    run: {
      ...nightOn(SATURDAY),
      produced: [{ productId: "roll", units: 540, unitCostCents: 15 }],
      dispatched: [{ customerId: "hotel", productId: "roll", units: 540 }],
    },
    workDays: USUAL_WORK_DAYS,
    specialOrders: [instead],
    history: usualRolls,
    catalog: { products: [roll], customers: [hotel] },
  });
  expect(deliveries).toMatchObject([
    { deliveryDate: "2026-08-16", sales: [{ customerId: "hotel", dispatchedUnits: 500 }] },
    { deliveryDate: "2026-08-17", sales: [{ customerId: "hotel", dispatchedUnits: 40 }] },
  ]);
});
