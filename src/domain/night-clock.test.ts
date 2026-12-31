import { describe, expect, it } from "vitest";
import { cartsOnTheFloor } from "./carts-on-the-floor";
import { cartsToTakeOut, coolingCarts, minutesWithoutColdReading, nightDelay, overdueRecords } from "./night-clock";
import type { DoughRecord, NightFloor, RoomReading } from "./night-floor";
import { floorWith, NIGHT, oneOven, programOf } from "./test-plant";
import { doughsAtNoon, floorOf, minuteAt, momentAt, NEXT_DAY, rackWith } from "./test-racks";

const { carts: planned } = programOf({ roll: 500 }, oneOven);

function delayAt(clock: string, floor: NightFloor, stage: "picked" | "produced" = "picked") {
  return nightDelay(
    { stage, deliveryDates: [NEXT_DAY] },
    cartsOnTheFloor(planned, floor, oneOven),
    oneOven,
    floor,
    minuteAt(clock),
  );
}

const firstOnTime = floorWith({ 1: momentAt("00:10") });

describe("nightDelay", () => {
  it("says nothing before the first rack leaves the oven, nor after the count", () => {
    expect(delayAt("04:00", floorWith({}))).toEqual({ cart: null, routes: [] });
    expect(delayAt("04:00", firstOnTime, "produced")).toEqual({ cart: null, routes: [] });
  });

  it("calls the next rack late after fifteen minutes", () => {
    expect(planned[1]?.outAt).toBe(minuteAt("00:40"));
    expect(delayAt("00:55", firstOnTime).cart).toBeNull();
    expect(delayAt("00:56", firstOnTime).cart).toEqual({ number: 2, minutes: 16 });
    expect(delayAt("01:05", firstOnTime)).toEqual({ cart: { number: 2, minutes: 25 }, routes: [] });
  });

  it("warns about the route when the racks that follow no longer have the time to spare", () => {
    expect(delayAt("01:30", firstOnTime)).toMatchObject({
      cart: { number: 2, minutes: 50 },
      routes: [{ route: { id: "early" }, minutes: 20 }],
    });
  });

  it("keeps the delay of the oven apart from a rack that another one passed", () => {
    const passed = floorWith({ 2: momentAt("00:40") });
    expect(delayAt("01:00", passed)).toEqual({ cart: { number: 1, minutes: 50 }, routes: [] });
  });

  it("remembers the hour of what left the oven late, until it is packed", () => {
    const baked = { 1: "00:10", 2: "00:40", 3: "01:10", 4: "01:40", 5: "03:00" };
    const late = Object.fromEntries(Object.entries(baked).map(([cart, clock]) => [cart, momentAt(clock)]));
    expect(delayAt("03:05", floorWith(late)).routes).toMatchObject([{ minutes: 20 }]);
    const packed = { 5: momentAt("03:40") };
    expect(delayAt("03:45", floorWith(late, packed)).routes).toEqual([]);
  });

  it("adds the stops, and forgets a route that already left", () => {
    const startedAt = momentAt("00:00");
    const stop = { id: "stop", area: "oven", oven: null, cause: "power", startedAt, minutes: 60 } as const;
    const stopped = { ...floorWith({}), stops: [stop] };
    expect(delayAt("00:00", stopped)).toMatchObject({ cart: null, routes: [{ minutes: 30 }] });
    const departures = [{ routeId: "early", deliveryDate: NEXT_DAY, driver: "", at: momentAt("00:00") }];
    expect(delayAt("00:00", { ...stopped, departures }).routes).toEqual([]);
  });
});

describe("coolingCarts", () => {
  const coolingAt = (clock: string, floor: NightFloor) =>
    coolingCarts(cartsOnTheFloor(planned, floor, oneOven), oneOven, minuteAt(clock));

  it("counts the racks between the oven and the bag, and how long the oldest waits", () => {
    const baked = { 1: momentAt("00:10"), 2: momentAt("00:40"), 3: momentAt("01:10") };
    const packed = { 1: momentAt("01:15") };
    expect(coolingAt("01:20", floorWith(baked, packed))).toEqual({
      count: 2,
      units: 200,
      oldestMinutes: 40,
      isTooLong: false,
      freeRacks: 18,
    });
    expect(coolingAt("00:05", floorWith({}))).toBeNull();
  });

  it("waits too long after the time to cool and to pack", () => {
    expect(coolingAt("01:40", firstOnTime)?.isTooLong).toBe(false);
    expect(coolingAt("01:41", firstOnTime)?.isTooLong).toBe(true);
  });

  it("has no free rack, and never less than none, when more bread cools than the bakery has racks for", () => {
    const floor = floorWith({ 1: momentAt("00:10"), 2: momentAt("00:40") });
    const freeWith = (coolingRacks: number) =>
      coolingCarts(cartsOnTheFloor(planned, floor, oneOven), { ...oneOven, coolingRacks }, minuteAt("00:45"))
        ?.freeRacks;
    expect([3, 2, 1].map(freeWith)).toEqual([1, 0, 0]);
  });
});

describe("overdueRecords", () => {
  const overdueAt = (clock: string, floor: NightFloor, stage: "picked" | "produced" = "picked") =>
    overdueRecords({ stage }, cartsOnTheFloor(planned, floor, oneOven), floor, minuteAt(clock));
  const allDoughs = doughsAtNoon(5);

  it("waits for noon and fifteen minutes more before it asks for the doughs", () => {
    const nothing = floorOf([]);
    expect(overdueAt("12:15", nothing)).toBeNull();
    const fourRacks = { step: "dough", carts: 4, since: minuteAt("12:00"), isNothingWritten: true };
    expect(overdueAt("12:16", nothing)).toEqual(fourRacks);
    expect(overdueAt("12:35", nothing)?.carts).toBe(4);
    expect(overdueAt("12:36", nothing)?.carts).toBe(5);
  });

  it("asks only for the doughs that nobody wrote and that were not lost", () => {
    const threeDoughs = floorOf(doughsAtNoon(3));
    const twoLeft = { step: "dough", carts: 2, since: minuteAt("12:00"), isNothingWritten: false };
    expect(overdueAt("12:36", threeDoughs)).toEqual(twoLeft);
    const loss = { id: "loss", productId: "roll", units: 100, cause: "dough", destination: "discard" } as const;
    const fourthLost = { ...threeDoughs, losses: [{ ...loss, cartNumber: 4 }] };
    expect(overdueAt("12:36", fourthLost)).toEqual({ ...twoLeft, carts: 1, since: minuteAt("12:20") });
  });

  it("asks for the bread once the first rack should be out of the oven", () => {
    const made = floorOf(allDoughs);
    expect(overdueAt("00:25", made)).toBeNull();
    const bread = { step: "baked", carts: 1, since: minuteAt("00:10"), isNothingWritten: false };
    expect(overdueAt("00:26", made)).toEqual(bread);
    expect(overdueAt("00:56", made)).toEqual({ ...bread, carts: 2 });
  });

  it("counts a silent night from its first dough, unless a dough was approved", () => {
    const silent = { step: "baked", carts: 1, since: minuteAt("12:00"), isNothingWritten: true };
    expect(overdueAt("00:26", floorOf([]))).toEqual(silent);
    const at = momentAt("12:00");
    const approved: DoughRecord = { productId: "roll", number: 1, celsius: 23, pieceGrams: null, by: "Ana", at };
    const withApproval = { ...silent, since: minuteAt("00:10"), isNothingWritten: false };
    expect(overdueAt("00:26", floorOf([], { doughs: [approved] }))).toEqual(withApproval);
  });

  it("asks nothing about the bread after the first rack is out, nor about anything after the count", () => {
    const firstOut = floorOf(doughsAtNoon(5, { 1: { baked: "00:10" } }));
    expect(overdueAt("03:00", firstOut)).toBeNull();
    expect(overdueAt("03:00", floorOf([]), "produced")).toBeNull();
  });
});

describe("cartsToTakeOut", () => {
  const { carts: eightRacks } = programOf({ roll: 800 }, oneOven);
  const toTakeOutAt = (clock: string, floor: NightFloor) =>
    cartsToTakeOut(cartsOnTheFloor(eightRacks, floor, oneOven), minuteAt(clock));

  it("names each rack at its hour, until somebody takes it out", () => {
    expect(toTakeOutAt("20:49", floorOf(doughsAtNoon(8)))).toEqual([]);
    expect(toTakeOutAt("20:50", floorOf(doughsAtNoon(8)))).toEqual([1]);
    expect(toTakeOutAt("21:20", floorOf(doughsAtNoon(8, { 1: { leftCold: "20:50" } })))).toEqual([2]);
    expect(toTakeOutAt("21:20", floorOf([]))).toEqual([]);
  });

  it("keeps the later racks in the cold for as long as the oven is late", () => {
    const firstOut = { 1: { baked: "22:40" } };
    expect(toTakeOutAt("00:20", floorOf(doughsAtNoon(8, firstOut)))).toEqual([2, 3, 4, 5]);
    const secondLate = { ...firstOut, 2: { baked: "00:20" } };
    expect(toTakeOutAt("00:20", floorOf(doughsAtNoon(8, secondLate)))).toEqual([3, 4, 5, 6]);
  });
});

describe("minutesWithoutColdReading", () => {
  const measured = (room: RoomReading["room"], clock: string): RoomReading => ({
    room,
    celsius: room === "cold-room" ? 4 : 27,
    at: momentAt(clock),
  });
  const withoutReadingAt = (clock: string, floor: NightFloor) =>
    minutesWithoutColdReading(cartsOnTheFloor(planned, floor, oneOven), floor, minuteAt(clock));
  const twoRacks = [rackWith(1, { dough: "12:00" }), rackWith(2, { dough: "13:00" })];

  it("warns two hours after the first dough went into the cold", () => {
    expect(withoutReadingAt("13:59", floorOf(twoRacks))).toBeNull();
    expect(withoutReadingAt("14:00", floorOf(twoRacks))).toBe(120);
  });

  it("starts again at each reading of the cold room, and only of the cold room", () => {
    const read = floorOf(twoRacks, { rooms: [measured("cold-room", "13:30"), measured("proofing", "15:00")] });
    expect(withoutReadingAt("15:29", read)).toBeNull();
    expect(withoutReadingAt("15:31", read)).toBe(121);
  });

  it("does not count the hours before the dough that is in the cold", () => {
    const emptyRoom: RoomReading = { room: "cold-room", celsius: 4, at: `${NIGHT}T10:00:00-03:00` };
    expect(withoutReadingAt("13:59", floorOf(twoRacks, { rooms: [emptyRoom] }))).toBeNull();
    expect(withoutReadingAt("14:00", floorOf(twoRacks, { rooms: [emptyRoom] }))).toBe(120);
    const firstLeft = floorOf([rackWith(1, { dough: "12:00", leftCold: "13:50" }), rackWith(2, { dough: "13:00" })]);
    expect(withoutReadingAt("14:59", firstLeft)).toBeNull();
    expect(withoutReadingAt("15:00", firstLeft)).toBe(120);
  });

  it("asks nothing when the cold room is empty", () => {
    expect(withoutReadingAt("18:00", floorOf([]))).toBeNull();
    expect(withoutReadingAt("18:00", floorOf([rackWith(1, { dough: "12:00", leftCold: "14:00" })]))).toBeNull();
  });
});
