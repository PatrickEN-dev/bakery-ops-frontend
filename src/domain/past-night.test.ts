import { describe, expect, it } from "vitest";
import type { ReportedDelivery } from "./history";
import { momentOfNight, punctuality, racksOfNight, salesOfNight, shortDeliveries, type PastNight } from "./past-night";
import { closedRun, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";

const TUESDAY = "2026-08-11";
const run = closedRun(TUESDAY);

function nightWithRacksOutAt(...minutes: number[]): PastNight {
  return {
    run,
    plant: PLANT_WITH_TWO_STOPS,
    specialOrders: [],
    floor: {
      productionDate: TUESDAY,
      carts: minutes.map((outAt, index) => ({
        cartNumber: index + 1,
        readings: [{ step: "baked", celsius: 97, at: momentOfNight(TUESDAY, outAt) }],
      })),
      losses: [],
      stops: [],
      rooms: [],
      departures: [],
      signatures: [],
      cleaning: [],
      lateOrders: [],
      doughs: [],
    },
  };
}

const plannedOutAt = racksOfNight(nightWithRacksOutAt(), ROLL_AND_CROQUETTE).map(({ cart }) => cart.outAt);

describe("racks of a closed night", () => {
  it("gives each rack the lot of its label", () => {
    expect(racksOfNight(nightWithRacksOutAt(), ROLL_AND_CROQUETTE).map(({ lot }) => lot)).toEqual([
      "1108-01",
      "1108-02",
    ]);
  });

  it("counts as on time a rack that left the oven less than 10 minutes after the plan", () => {
    const [first = 0, second = 0] = plannedOutAt;
    const racks = racksOfNight(nightWithRacksOutAt(first + 9, second + 10), ROLL_AND_CROQUETTE);
    expect(racks.map(({ minutesLate }) => minutesLate)).toEqual([9, 10]);
    expect(punctuality(racks)).toEqual({ written: 2, onTime: 1 });
  });

  it("does not count a rack without a written time", () => {
    const [first = 0] = plannedOutAt;
    expect(punctuality(racksOfNight(nightWithRacksOutAt(first - 5), ROLL_AND_CROQUETTE))).toEqual({
      written: 1,
      onTime: 1,
    });
  });
});

describe("customers who got less", () => {
  it("tells what was missing for each one", () => {
    const dispatched = [
      { customerId: "market", productId: "roll", units: 390 },
      { customerId: "school", productId: "roll", units: 200 },
    ];
    expect(shortDeliveries(closedRun(TUESDAY, dispatched))).toEqual([
      { customerId: "market", missing: [{ productId: "roll", units: 10 }] },
    ]);
  });

  it("is empty when everything ordered was shipped", () => {
    expect(shortDeliveries(run)).toEqual([]);
  });
});

describe("what customers sold from a night", () => {
  const delivery = (deliveryDate: string, soldUnits: number | null): ReportedDelivery => ({
    deliveryDate,
    productId: "roll",
    producedUnits: 400,
    unitCostCents: 15,
    salePriceCents: 58,
    sales: [{ customerId: "market", dispatchedUnits: 400, soldUnits }],
  });

  it("adds only the deliveries of that night", () => {
    const history = [delivery("2026-08-11", 100), delivery("2026-08-12", 380)];
    expect(salesOfNight(history, run)).toEqual({ sold: [{ productId: "roll", units: 380 }], withoutAnswer: 0 });
  });

  it("counts the customers who have not answered yet", () => {
    expect(salesOfNight([delivery("2026-08-12", null)], run).withoutAnswer).toBe(1);
  });
});
