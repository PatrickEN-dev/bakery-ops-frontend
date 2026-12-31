import { expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { Customer, Product } from "./catalog";
import { closeNight, unitsOfEachDelivery } from "./closed-night";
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

it("gives the day ordered ahead exactly its order, whatever the other day usually gets", () => {
  const monday = { ...instead, deliveryDate: "2026-08-17", items: [{ productId: "roll", units: 300 }] };
  const busySunday = usualRolls.map((day, index) => ({
    ...day,
    sales: [{ customerId: "hotel", dispatchedUnits: index === 0 ? 2_000 : 1_550, soldUnits: null }],
  }));
  const night = {
    deliveryDates: ["2026-08-16", "2026-08-17"],
    workDays: USUAL_WORK_DAYS,
    specialOrders: [monday],
    history: busySunday,
  };
  const line = { customerId: "hotel", productId: "roll" };
  expect(unitsOfEachDelivery({ ...line, units: 2_075 }, night)).toEqual([1_775, 300]);
  expect(unitsOfEachDelivery({ ...line, units: 200 }, night)).toEqual([0, 200]);
  expect(unitsOfEachDelivery({ ...line, units: 2_075 }, { ...night, history: [] })).toEqual([1_775, 300]);
});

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
