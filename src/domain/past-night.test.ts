import { describe, expect, it } from "vitest";
import type { ReportedDelivery } from "./history";
import type { BreadLoss, Departure, Reading } from "./night-floor";
import {
  lateDepartures,
  lossesByBread,
  minutesLateOnTheRoad,
  momentOfNight,
  punctuality,
  racksOfNight,
  restSpread,
  salesOfNight,
  shortDeliveries,
  type PastNight,
} from "./past-night";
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

  it("counts as on time a rack that left the oven at most 15 minutes after the plan", () => {
    const [first = 0, second = 0] = plannedOutAt;
    const racks = racksOfNight(nightWithRacksOutAt(first + 15, second + 16), ROLL_AND_CROQUETTE);
    expect(racks.map(({ minutesLate }) => minutesLate)).toEqual([15, 16]);
    expect(punctuality(racks)).toEqual({ total: 2, written: 2, onTime: 1 });
  });

  it("does not count a rack without a written time", () => {
    const [first = 0] = plannedOutAt;
    expect(punctuality(racksOfNight(nightWithRacksOutAt(first - 5), ROLL_AND_CROQUETTE))).toEqual({
      total: 2,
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

type RackHours = { dough?: number; leftCold?: number; baked?: number };

const nightWithNothingWritten = nightWithRacksOutAt();
const lossOf = (loss: Partial<BreadLoss>): BreadLoss => ({
  id: "loss",
  productId: "roll",
  units: 300,
  cause: "burned",
  destination: "discard",
  cartNumber: null,
  ...loss,
});

function racksWith(hours: RackHours[], losses: BreadLoss[] = [], plant = PLANT_WITH_TWO_STOPS) {
  const readingAt = (step: Reading["step"], celsius: number, minutes: number | undefined): Reading[] =>
    minutes === undefined ? [] : [{ step, celsius, at: momentOfNight(TUESDAY, minutes) }];
  const carts = hours.map(({ dough, leftCold, baked }, index) => ({
    cartNumber: index + 1,
    readings: [...readingAt("dough", 23, dough), ...readingAt("baked", 97, baked)],
    leftColdAt: leftCold === undefined ? undefined : momentOfNight(TUESDAY, leftCold),
  }));
  const floor = { ...nightWithNothingWritten.floor, carts, losses };
  return racksOfNight({ ...nightWithNothingWritten, plant, floor }, ROLL_AND_CROQUETTE);
}

describe("the rest of the racks in the cold", () => {
  const restsOf = (...hours: RackHours[]) => racksWith(hours).map(({ restMinutes }) => restMinutes);

  it("goes from the dough until the rack leaves the cold, or until it had to warm up before the oven", () => {
    expect(restsOf({ dough: 830, baked: 1_540 }, { dough: 840, leftCold: 1_400, baked: 1_570 })).toEqual([600, 560]);
  });

  it("is not known without the dough, nor while nobody wrote when the rack left", () => {
    expect(restsOf({ baked: 1_540 }, { dough: 840 })).toEqual([null, null]);
  });

  it("does not exist for a bread that never goes to the cold", () => {
    const { roll } = PLANT_WITH_TWO_STOPS.baking;
    const plant = { ...PLANT_WITH_TWO_STOPS, baking: { roll: { ...roll, restsInTheCold: false } } };
    const [first] = racksWith([{ dough: 830, leftCold: 1_400, baked: 1_540 }], [], plant);
    expect(first?.restMinutes).toBeNull();
  });

  it("compares the racks with their average, and needs at least two of them", () => {
    const racksResting = (...rests: (number | null)[]) =>
      racksWith([]).flatMap((rack, index) =>
        index === 0 ? rests.map((restMinutes) => ({ ...rack, restMinutes })) : [],
      );
    expect(restSpread(racksResting(500, null, 600, 640))).toEqual({ shortest: 500, longest: 640, deviation: 59 });
    expect(restSpread(racksResting(600, null))).toBeNull();
  });
});

describe("a rack left behind", () => {
  const leftBehind = (hours: RackHours[], losses: BreadLoss[] = []) =>
    racksWith(hours, losses).map((rack) => rack.leftBehind);

  it("is named by the rack that left the oven before it", () => {
    expect(leftBehind([{ baked: 1_570 }, { baked: 1_540 }])).toEqual([null, 1]);
    expect(leftBehind([{ baked: 1_540 }, { baked: 1_570 }])).toEqual([null, null]);
  });

  it("is not named when it was lost, or when nobody wrote its hour", () => {
    expect(leftBehind([{ baked: 1_570 }, { baked: 1_540 }], [lossOf({ cartNumber: 1 })])).toEqual([null, null]);
    expect(leftBehind([{}, { baked: 1_540 }])).toEqual([null, null]);
  });
});

describe("the departures of a night", () => {
  const leaving = (at: string, deliveryDate = "2026-08-12", routeId = "early"): Departure => ({
    routeId,
    deliveryDate,
    driver: "Ana",
    at: `${at}:00-03:00`,
  });
  const onTime = leaving("2026-08-12T04:45");
  const late = leaving("2026-08-12T04:46");

  it("are late from the sixteenth minute on, counted from the hour of the route", () => {
    const departures = [leaving("2026-08-12T04:00"), onTime, late];
    expect(departures.map((one) => minutesLateOnTheRoad(one, PLANT_WITH_TWO_STOPS))).toEqual([0, 0, 16]);
    const night = { ...nightWithNothingWritten, floor: { ...nightWithNothingWritten.floor, departures } };
    expect(lateDepartures(night)).toEqual([late]);
  });

  it("have the hour of their own day on the second delivery of a Saturday night", () => {
    expect(minutesLateOnTheRoad(leaving("2026-08-17T05:00", "2026-08-17"), PLANT_WITH_TWO_STOPS)).toBe(30);
  });

  it("are never late on a route that no longer exists", () => {
    const old = leaving("2026-08-12T09:00", "2026-08-12", "old");
    expect(minutesLateOnTheRoad(old, PLANT_WITH_TWO_STOPS)).toBe(0);
  });
});

describe("the bread that a night lost", () => {
  const nightThatLost = (rolls: number, croquettes: number, losses: BreadLoss[]) => ({
    run: closedRun(TUESDAY, [
      { customerId: "market", productId: "roll", units: 400 },
      { customerId: "school", productId: "roll", units: 200 - rolls },
      { customerId: "school", productId: "croquette", units: 50 - croquettes },
    ]),
    floor: { ...nightWithNothingWritten.floor, losses },
  });

  it("adds what was written to what stayed in the bakery, the costliest bread first", () => {
    const losses = [lossOf({ units: 2, cartNumber: 1 }), lossOf({ units: 5, cartNumber: 2 })];
    expect(lossesByBread(nightThatLost(3, 5, losses))).toMatchObject([
      { productId: "croquette", lossCents: 200, losses: [{ cause: "left-over", destination: "crumbs", units: 5 }] },
      {
        productId: "roll",
        lossCents: 150,
        losses: [
          { cause: "burned", destination: "discard", units: 7 },
          { cause: "left-over", destination: "crumbs", units: 3 },
        ],
      },
    ]);
  });

  it("keeps apart the blocked bread that is still waiting for a decision", () => {
    const blocked = lossOf({ cause: "suspect", destination: "held", units: 20 });
    const decision = { outcome: "discarded", at: "2026-08-13T12:00:00Z" } as const;
    const [roll, ...others] = lossesByBread(nightThatLost(0, 0, [blocked, { ...blocked, units: 30, decision }]));
    expect(roll?.losses.map(({ units, decision: decided }) => [units, decided?.outcome])).toEqual([
      [30, "discarded"],
      [20, undefined],
    ]);
    expect(others).toEqual([]);
  });

  it("is nothing when everything that was made was shipped", () => {
    expect(lossesByBread(nightThatLost(0, 0, []))).toEqual([]);
  });
});
