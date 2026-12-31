import { describe, expect, it } from "vitest";
import { floorAttention } from "./floor-attention";
import type { NightFloor, NightStop, RoomReading } from "./night-floor";
import type { PastNight } from "./past-night";
import type { Plant } from "./plant";
import type { ProductionRun } from "./production-run";
import { closedRun, nightOn, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";
import { breadOf, floorWith, NIGHT, oneOven } from "./test-plant";
import { doughsAtNoon, floorOf, minuteAt, momentAt, NEXT_DAY, rackWith } from "./test-racks";

const roll = breadOf("roll");
const orderOf = (customerId: string, units: number) => ({
  customerId,
  productId: "roll",
  units,
  originalUnits: units,
});
const picking = { picked: [], recipes: [{ productId: "roll", recipe: roll.recipe }] };
const counted = { produced: [], pickedCostCents: 0, extraUse: [] };

type Night = { plant?: Plant; orders?: ProductionRun["orders"]; stage?: "picked" | "produced" };

function attentionAt(
  clock: string,
  floor: NightFloor,
  { plant = oneOven, orders = [orderOf("market", 500)], stage = "picked" }: Night = {},
) {
  const night = { productionDate: NIGHT, deliveryDates: [NEXT_DAY], orders, ...picking };
  return floorAttention({
    run: stage === "picked" ? { ...night, stage } : { ...night, ...counted, stage },
    catalog: { products: [roll], ingredients: [] },
    plant,
    floor,
    nights: [],
    plannedDeliveries: [],
    specialOrders: [],
    now: new Date(momentAt(clock)),
  });
}

const kindsAt = (...night: Parameters<typeof attentionAt>) => attentionAt(...night).map(({ kind }) => kind);

const stopFrom = (clock: string, minutes: number | null): NightStop => ({
  id: "stop",
  area: "oven",
  oven: null,
  cause: "power",
  startedAt: momentAt(clock),
  minutes,
});
const roomAt = (room: RoomReading["room"], celsius: number, clock: string): RoomReading => ({
  room,
  celsius,
  at: momentAt(clock),
});
const marketLeft = { routeId: "early", deliveryDate: NEXT_DAY, driver: "Ana", at: momentAt("04:30") };
const allPacked = floorWith(
  Object.fromEntries([1, 2, 3, 4, 5].map((cart) => [cart, momentAt("00:10")])),
  Object.fromEntries([1, 2, 3, 4, 5].map((cart) => [cart, momentAt("02:00")])),
);

describe("a route that will be late", () => {
  const coldRoomRight = { rooms: [roomAt("cold-room", 4, "00:00")] };

  it("follows the open stop that holds it, and then the minutes that it took", () => {
    const stillStopped = stopFrom("23:50", null);
    const waiting = floorOf(doughsAtNoon(5), { ...coldRoomRight, stops: [stillStopped] });
    expect(attentionAt("01:00", waiting)).toEqual([
      { kind: "stopped", stops: [stillStopped], ovens: 1 },
      {
        kind: "route-late",
        route: oneOven.routes[0],
        minutes: 40,
        others: 0,
        routes: oneOven.routes,
        cart: null,
        stoppedMinutes: 0,
        isOvenStopped: true,
      },
    ]);
    const isBack = { ...waiting, stops: [stopFrom("23:50", 70)] };
    expect(attentionAt("01:00", isBack)).toMatchObject([
      { kind: "route-late", minutes: 40, stoppedMinutes: 70, isOvenStopped: false },
    ]);
  });

  it("names the first route to leave and counts the others", () => {
    const school = { id: "dawn", leavesAt: 1_740, customerIds: ["school"] };
    const night = {
      plant: { ...oneOven, routes: [school, ...oneOven.routes] },
      orders: [orderOf("market", 300), orderOf("school", 200)],
    };
    const stopped = floorOf(doughsAtNoon(5), { ...coldRoomRight, stops: [stopFrom("00:20", 90)] });
    expect(attentionAt("01:50", stopped, night)).toMatchObject([
      { kind: "route-late", route: { id: "early" }, minutes: 30, others: 1 },
    ]);
  });

  it("is not asked about as a route that nobody saw leaving", () => {
    const nothingWritten = floorOf([], { stops: [stopFrom("23:50", 120)] });
    expect(kindsAt("04:46", nothingWritten)).toEqual(["route-late", "nothing-written"]);
  });
});

describe("what nobody wrote", () => {
  const noon = minuteAt("12:00");

  it("says that nothing was written, or how many doughs are late once something was", () => {
    expect(attentionAt("12:15", floorOf([]))).toEqual([]);
    expect(attentionAt("12:16", floorOf([]))).toEqual([
      { kind: "nothing-written", since: noon, isNothingWritten: true },
    ]);
    expect(attentionAt("12:16", floorOf(doughsAtNoon(1)))).toEqual([{ kind: "dough-late", since: noon, carts: 3 }]);
  });

  it("asks for the bread when only the doughs were written", () => {
    const made = floorOf(doughsAtNoon(5), { rooms: [roomAt("cold-room", 4, "23:00")] });
    expect(attentionAt("00:26", made)).toEqual([
      { kind: "nothing-written", since: minuteAt("00:10"), isNothingWritten: false },
    ]);
  });

  it("stops asking when every route already left", () => {
    expect(kindsAt("04:46", floorOf([]))).toEqual(["not-seen-leaving", "nothing-written"]);
    expect(kindsAt("04:46", floorOf([], { departures: [marketLeft] }))).toEqual([]);
  });
});

describe("a route that nobody saw leaving", () => {
  const forgotten = { kind: "not-seen-leaving", waiting: oneOven.routes, routes: oneOven.routes };

  it("is asked about after fifteen minutes, until somebody marks it", () => {
    expect(attentionAt("04:45", allPacked)).toEqual([]);
    expect(attentionAt("04:46", allPacked)).toEqual([forgotten]);
    expect(attentionAt("04:46", { ...allPacked, departures: [marketLeft] })).toEqual([]);
  });

  it("waits for its bread to be packed, or for the count of the night", () => {
    const stillCooling = rackWith(5, { dough: "12:00", baked: "02:10" });
    const oneCooling = { ...allPacked, carts: [...allPacked.carts.slice(0, 4), stillCooling] };
    expect(kindsAt("04:46", oneCooling)).toEqual(["packing"]);
    expect(attentionAt("04:46", oneCooling, { stage: "produced" })).toEqual([forgotten]);
  });

  it("is asked about also when its bread shares the rack of an earlier route", () => {
    const school = { id: "dawn", leavesAt: 1_740, customerIds: ["school"] };
    const night = {
      plant: { ...oneOven, routes: [...oneOven.routes, school] },
      orders: [orderOf("market", 60), orderOf("school", 40)],
    };
    const packed = floorWith({ 1: momentAt("00:10") }, { 1: momentAt("02:00") });
    const marketOnTheRoad = { ...packed, departures: [marketLeft] };
    expect(attentionAt("05:16", marketOnTheRoad, night)).toMatchObject([
      { kind: "not-seen-leaving", waiting: [{ id: "dawn" }] },
    ]);
  });

  it("never means the customers that pick their bread up", () => {
    expect(attentionAt("11:00", allPacked, { plant: { ...oneOven, routes: [] } })).toEqual([]);
  });
});

describe("the later deliveries of the night before", () => {
  const SATURDAY = "2026-08-15";
  const MONDAY = "2026-08-17";
  const attentionOnMonday = (now: string, departureDates: string[] = []) => {
    const saturday: PastNight = {
      run: closedRun(SATURDAY),
      plant: PLANT_WITH_TWO_STOPS,
      specialOrders: [],
      floor: {
        ...floorOf([]),
        productionDate: SATURDAY,
        departures: departureDates.map((deliveryDate) => ({ ...marketLeft, deliveryDate })),
      },
    };
    return floorAttention({
      run: { ...nightOn(MONDAY), orders: [], stage: "open" },
      catalog: { products: ROLL_AND_CROQUETTE, ingredients: [] },
      plant: PLANT_WITH_TWO_STOPS,
      floor: { ...floorOf([]), productionDate: MONDAY },
      nights: [saturday],
      plannedDeliveries: [],
      specialOrders: [],
      now: new Date(`${now}:00-03:00`),
    });
  };

  it("are asked about on their own day, after the hour of the route", () => {
    expect(attentionOnMonday("2026-08-16T05:00")).toEqual([]);
    expect(attentionOnMonday("2026-08-17T04:45")).toEqual([]);
    expect(attentionOnMonday("2026-08-17T04:46")).toMatchObject([
      { kind: "not-seen-leaving", waiting: [{ id: "early" }] },
    ]);
  });

  it("are not taken as gone because the first delivery left", () => {
    expect(attentionOnMonday("2026-08-17T04:46", ["2026-08-16"])).toHaveLength(1);
    expect(attentionOnMonday("2026-08-17T04:46", ["2026-08-16", MONDAY])).toEqual([]);
  });
});

describe("the rooms and the racks", () => {
  it("asks for a reading of the cold room, but not while a bad one waits for an answer", () => {
    const made = doughsAtNoon(5);
    const warmProofing = roomAt("proofing", 20, "13:00");
    expect(attentionAt("16:00", floorOf(made, { rooms: [warmProofing] }))).toEqual([
      { kind: "rooms", readings: [warmProofing] },
      { kind: "cold-room-unread", minutes: 240 },
    ]);
    const warmCold = roomAt("cold-room", 8, "13:00");
    expect(attentionAt("16:00", floorOf(made, { rooms: [warmCold] }))).toEqual([
      { kind: "rooms", readings: [warmCold] },
    ]);
  });

  it("names the rack whose last temperature was refused", () => {
    const reading = { step: "dough" as const, celsius: 30, at: momentAt("12:05") };
    expect(attentionAt("12:10", floorOf([{ cartNumber: 1, readings: [reading] }]))).toEqual([
      { kind: "carts-held", carts: [{ cartNumber: 1, reading }] },
    ]);
  });
});

describe("the bread that cools", () => {
  const twoRacks = { orders: [orderOf("market", 200)] };
  const oneRackToCool = { ...twoRacks, plant: { ...oneOven, coolingRacks: 1 } };
  const firstOut = rackWith(1, { dough: "12:00", leftCold: "23:50", baked: "01:40" });
  const secondWaits = floorOf([firstOut, rackWith(2, { dough: "12:00", leftCold: "00:20" })]);

  it("needs a free rack only while there is more bread to bake", () => {
    expect(attentionAt("01:45", secondWaits, twoRacks)).toEqual([]);
    expect(attentionAt("01:45", secondWaits, oneRackToCool)).toEqual([
      { kind: "packing", count: 1, oldestMinutes: 5, isTooLong: false, hasNoFreeRack: true },
    ]);
    const bothOut = floorOf([firstOut, rackWith(2, { dough: "12:00", leftCold: "00:20", baked: "02:10" })]);
    expect(attentionAt("02:15", bothOut, oneRackToCool)).toEqual([]);
  });

  it("is packed after the time to cool and to pack, and never asked about after the count", () => {
    const bothOut = floorOf([firstOut, rackWith(2, { dough: "12:00", leftCold: "00:20", baked: "02:10" })]);
    expect(attentionAt("03:10", bothOut, twoRacks)).toEqual([]);
    expect(attentionAt("03:11", bothOut, twoRacks)).toEqual([
      { kind: "packing", count: 2, oldestMinutes: 91, isTooLong: true, hasNoFreeRack: false },
    ]);
    expect(attentionAt("03:11", bothOut, { ...twoRacks, stage: "produced" })).toEqual([]);
  });
});
