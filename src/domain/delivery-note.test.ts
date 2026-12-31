import { expect, it } from "vitest";
import { routesWithStops } from "./delivery-note";

const plant = {
  pickupAt: 1_860,
  routes: [
    { id: "late", leavesAt: 1_790, customerIds: ["school"] },
    { id: "early", leavesAt: 1_710, customerIds: ["market"] },
    { id: "empty", leavesAt: 1_750, customerIds: ["hotel"] },
  ],
};
const shipped = (customerId: string, units: number) => ({ customerId, productId: "roll", units });

it("sends only the routes that carry something, in the order that they leave, and never the pickup", () => {
  const units = [shipped("school", 100), shipped("market", 50), shipped("hotel", 0), shipped("neighbor", 20)];
  expect(routesWithStops(plant, units).map(({ id }) => id)).toEqual(["early", "late"]);
});
