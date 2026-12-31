import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { BreadLoss } from "./night-floor";
import type { PastNight } from "./past-night";
import { lotsReceived } from "./received-lots";
import { closedRun, ORDERED, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";
import { floorWith } from "./test-plant";

const TUESDAY = "2026-08-11";
const WEDNESDAY = "2026-08-12";
const SATURDAY = "2026-08-15";
const SUNDAY = "2026-08-16";
const MONDAY = "2026-08-17";

const nightOf = (productionDate: string, dispatched = ORDERED, losses: BreadLoss[] = []): PastNight => ({
  run: closedRun(productionDate, dispatched),
  plant: PLANT_WITH_TWO_STOPS,
  specialOrders: [],
  floor: { ...floorWith({}), productionDate, losses },
});
const received = (customerId: string, deliveryDate: string, nights = [nightOf(TUESDAY), nightOf(SATURDAY)]) =>
  lotsReceived(
    { customerId, deliveryDate },
    { nights, catalog: { products: ROLL_AND_CROQUETTE, ingredients: [] }, history: [], workDays: USUAL_WORK_DAYS },
  );

describe("the lots that a customer received", () => {
  it("are the racks with its bread, and only the day for what has no rack", () => {
    expect(received("market", WEDNESDAY)).toEqual([{ productId: "roll", lots: ["1108-01", "1108-02"] }]);
    expect(received("school", WEDNESDAY)).toEqual([
      { productId: "roll", lots: ["1108-02"] },
      { productId: "croquette", lots: ["1108"] },
    ]);
  });

  it("are only the ones of that delivery when a Saturday night baked for two days", () => {
    expect(received("market", SUNDAY)).toEqual([{ productId: "roll", lots: ["1508-01"] }]);
    expect(received("market", MONDAY)).toEqual([{ productId: "roll", lots: ["1508-02"] }]);
  });

  it("leave out a rack that was lost whole", () => {
    const loss = { id: "loss", productId: "roll", units: 300, cause: "burned", destination: "discard" } as const;
    const shipped = [{ customerId: "market", productId: "roll", units: 100 }];
    const night = nightOf(TUESDAY, shipped, [{ ...loss, cartNumber: 1 }]);
    expect(received("market", WEDNESDAY, [night])).toEqual([{ productId: "roll", lots: ["1108-02"] }]);
  });

  it("are not known for a day that no closed night baked for, nor for who received nothing", () => {
    expect(received("market", "2026-08-13")).toEqual([]);
    expect(received("moon", WEDNESDAY)).toEqual([]);
  });
});
