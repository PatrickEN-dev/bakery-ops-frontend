import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { CartRecord, Departure, NightFloor, NightStop } from "./night-floor";
import { countNightsWorked, lossStillToCount, nightThatDelivered, scoreboard, type Scoreboard } from "./night-results";
import type { PastNight } from "./past-night";
import type { Plant } from "./plant";
import type { CustomerQuantity } from "./production-run";
import { nightOn, ROLL_AND_CROQUETTE } from "./test-night";
import { floorWith, NIGHT, oneOven } from "./test-plant";

const THURSDAY = "2026-08-13";
const SATURDAY = "2026-08-15";
const SUNDAY = "2026-08-16";
const MONDAY = "2026-08-17";

const plant: Plant = {
  ...oneOven,
  ovens: 2,
  routes: [
    { id: "early", leavesAt: 1_710, customerIds: ["market", "school"] },
    { id: "late", leavesAt: 1_770, customerIds: ["moon"] },
  ],
};
const catalog = { products: ROLL_AND_CROQUETTE, ingredients: [] };

const line = (customerId: string, productId: string, units: number): CustomerQuantity => ({
  customerId,
  productId,
  units,
});
const ORDERED = [line("market", "roll", 250), line("school", "roll", 150), line("moon", "croquette", 100)];
const SHIPPED = [line("market", "roll", 250), line("school", "roll", 130), line("moon", "croquette", 100)];

const evening = (clock: string) => `${NIGHT}T${clock}:00-03:00`;
const morning = (clock: string) => `${THURSDAY}T${clock}:00-03:00`;

const rack = (cartNumber: number, doughAt: string, bakedAt: string, leftColdAt?: string): CartRecord => ({
  cartNumber,
  readings: [
    { step: "dough", celsius: 23, at: evening(doughAt) },
    { step: "baked", celsius: 97, at: morning(bakedAt) },
  ],
  leftColdAt: leftColdAt && evening(leftColdAt),
});
const RACKS = [
  rack(1, "13:50", "01:40"),
  rack(2, "13:00", "01:40", "23:00"),
  rack(3, "15:40", "02:30"),
  rack(4, "15:35", "02:25"),
];

const stopOf = (oven: number | null, clock: string, minutes: number): NightStop => ({
  id: `${oven}/${clock}`,
  area: "oven",
  oven,
  cause: "equipment",
  startedAt: morning(clock),
  minutes,
});
const leaving = (routeId: string, at: string, deliveryDate = THURSDAY): Departure => ({
  routeId,
  deliveryDate,
  driver: "Ana",
  at,
});
const DEPARTURES = [leaving("early", morning("04:45")), leaving("late", morning("05:46"))];

type Night = {
  productionDate?: string;
  made?: { rolls: number; croquettes: number };
  dispatched?: CustomerQuantity[];
  floor?: Partial<NightFloor>;
};

const MADE = { rolls: 380, croquettes: 100 };

function night({ productionDate = NIGHT, made = MADE, dispatched = SHIPPED, floor = {} }: Night): PastNight {
  return {
    run: {
      ...nightOn(productionDate),
      stage: "dispatched",
      orders: ORDERED.map((order) => ({ ...order, originalUnits: order.units })),
      picked: [],
      recipes: ROLL_AND_CROQUETTE.map(({ id: productId, recipe }) => ({ productId, recipe })),
      produced: [
        { productId: "roll", units: made.rolls, unitCostCents: 15 },
        { productId: "croquette", units: made.croquettes, unitCostCents: 40 },
      ],
      losses: [
        { productId: "roll", units: 20, unitCostCents: 15, cause: "burned", destination: "discard" },
        { productId: "croquette", units: 10, unitCostCents: 40, cause: "crushed", destination: "loose" },
      ],
      pickedCostCents: 0,
      extraUse: [],
      dispatched,
    },
    floor: { ...floorWith({}), productionDate, ...floor },
    plant,
    specialOrders: [],
  };
}

const writtenNight = night({ floor: { carts: RACKS, stops: [stopOf(1, "01:45", 20)], departures: DEPARTURES } });
const boardOf = (nights: PastNight[], deliveredUntil = THURSDAY) => scoreboard(nights, catalog, deliveredUntil);
const scoreIn = ({ scores }: Scoreboard, name: string) => {
  const score = scores.find((one) => one.name === name);
  return score && [score.value, score.isReached, score.nights];
};

describe("the scoreboard of the nights", () => {
  it("compares every target with a night that was written down", () => {
    const board = boardOf([writtenNight]);
    expect(board.scores.map(({ name, value, isReached }) => [name, value, isReached])).toEqual([
      ["oven-use", 0.71, false],
      ["racks-on-time", 0.75, false],
      ["oven-stopped", 20, false],
      ["cold-rest", 30, true],
      ["orders-on-time", 0.33, false],
      ["made", 0.96, true],
    ]);
    expect([board.measured, board.reached, board.writtenNights]).toEqual([6, 2, 1]);
    expect(board.ovenUse).toEqual({ running: 0.87, pace: 0.85, goodBread: 0.95 });
    expect(board.racks).toEqual({ written: 4, onTime: 3 });
  });

  it("takes the time of every oven when all of them stopped", () => {
    const stopped = night({ floor: { carts: RACKS, stops: [stopOf(null, "01:45", 20)] } });
    expect(boardOf([stopped]).ovenUse).toMatchObject({ running: 0.75, pace: 1 });
  });

  it("takes once the time that two stops of the same oven share", () => {
    const stops = [stopOf(null, "01:45", 20), stopOf(1, "01:45", 20)];
    expect(boardOf([night({ floor: { carts: RACKS, stops } })]).ovenUse).toMatchObject({ running: 0.75 });
  });

  it("counts once the minutes when two ovens were stopped together", () => {
    const stops = [stopOf(1, "01:00", 30), stopOf(2, "01:10", 30)];
    expect(scoreIn(boardOf([night({ floor: { carts: RACKS, stops } })]), "oven-stopped")).toEqual([40, false, 1]);
  });

  it("asks for less than 15 minutes stopped, and never rounds an average down to reach it", () => {
    const stoppedFor = (...minutes: number[]) =>
      scoreIn(boardOf(minutes.map((one) => night({ floor: { stops: [stopOf(1, "01:45", one)] } }))), "oven-stopped");
    expect(stoppedFor(14)).toEqual([14, true, 1]);
    expect(stoppedFor(14, 15)).toEqual([15, false, 2]);
  });

  it("takes a written night without a stop as a night that never stopped", () => {
    const board = boardOf([writtenNight, night({ floor: { carts: RACKS } })]);
    expect(scoreIn(board, "oven-stopped")).toEqual([10, true, 2]);
  });

  it("reaches the target of what was made from 95% on, rounded down", () => {
    const madeWith = (rolls: number) => scoreIn(boardOf([night({ made: { rolls, croquettes: 100 } })]), "made");
    expect(madeWith(375)).toEqual([0.95, true, 1]);
    expect(madeWith(374)).toEqual([0.94, false, 1]);
  });

  it("does not let too much of one bread hide what was missing of another", () => {
    const board = boardOf([night({ made: { rolls: 500, croquettes: 50 } })]);
    expect(scoreIn(board, "made")).toEqual([0.9, false, 1]);
  });

  it("measures only what was made on a night that nobody wrote down", () => {
    const board = boardOf([night({})]);
    expect(board.scores.filter(({ value }) => value !== null).map(({ name }) => name)).toEqual(["made"]);
    expect([board.measured, board.reached, board.writtenNights]).toEqual([1, 1, 0]);
    const names = ["oven-use", "racks-on-time", "oven-stopped", "cold-rest", "orders-on-time"];
    const both = boardOf([writtenNight, night({ productionDate: "2026-08-11" })]);
    const alone = boardOf([writtenNight]);
    expect(names.map((name) => scoreIn(both, name))).toEqual(names.map((name) => scoreIn(alone, name)));
    expect(scoreIn(both, "made")).toEqual([0.96, true, 2]);
  });

  it("takes a night as written from half of its racks on", () => {
    const written = (racks: number) => boardOf([night({ floor: { carts: RACKS.slice(0, racks) } })]).writtenNights;
    expect([written(1), written(2)]).toEqual([0, 1]);
  });

  it("leaves out only the orders of the route whose departure is missing", () => {
    const oneRoute = night({ floor: { departures: [leaving("early", morning("04:30"))] } });
    expect(scoreIn(boardOf([oneRoute]), "orders-on-time")).toEqual([0.5, false, 1]);
  });

  it("waits for the second departure of a Saturday night only once its day comes", () => {
    const sunday = leaving("early", `${SUNDAY}T04:30:00-03:00`, SUNDAY);
    const lateMonday = leaving("early", `${MONDAY}T04:46:00-03:00`, MONDAY);
    const ordersOnTime = (departures: Departure[], until: string) =>
      scoreIn(
        boardOf([night({ productionDate: SATURDAY, dispatched: ORDERED, floor: { departures } })], until),
        "orders-on-time",
      );
    expect(ordersOnTime([sunday], SUNDAY)).toEqual([1, true, 1]);
    expect(ordersOnTime([sunday], MONDAY)).toEqual([null, false, 0]);
    expect(ordersOnTime([sunday, lateMonday], MONDAY)).toEqual([0, false, 1]);
  });
});

describe("the nights behind the results", () => {
  const saturday = night({ productionDate: SATURDAY, dispatched: [line("market", "roll", 370)] });

  it("says what the last night lost while one of its deliveries is still out of the period", () => {
    const until = (lastDate: string, nights = [night({}), saturday]) => lossStillToCount(nights, { lastDate, days: 7 });
    expect(until(SUNDAY)).toEqual({ productionDate: SATURDAY, lossCents: 150 + 4_000 + 300 + 400 });
    expect(until(MONDAY)).toBeNull();
    expect(until(SUNDAY, [])).toBeNull();
  });

  it("finds the night that baked for a day, also for the second delivery of a Saturday", () => {
    const nights = [night({}), saturday];
    expect(nightThatDelivered(nights, MONDAY)).toBe(saturday);
    expect(nightThatDelivered(nights, SATURDAY)).toBeUndefined();
  });

  it("counts the nights with production before tonight, and each closed night once", () => {
    const week = { lastDate: SUNDAY, days: 7 };
    const worked = (nights: PastNight[]) => countNightsWorked(nights, week, USUAL_WORK_DAYS, SATURDAY);
    expect(worked([])).toBe(5);
    expect(worked([night({}), saturday])).toBe(6);
  });
});
