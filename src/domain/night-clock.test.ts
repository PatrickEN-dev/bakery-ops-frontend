import { describe, expect, it } from "vitest";
import { minutesAfterMidnightOf } from "./calendar";
import { cartsOnTheFloor } from "./carts-on-the-floor";
import { coolingCarts, nightDelay } from "./night-clock";
import type { NightFloor } from "./night-floor";
import { floorWith, NIGHT, oneOven, programOf } from "./test-plant";

const NEXT_DAY = "2026-08-13";
const afterMidnight = (clock: string) => `${NEXT_DAY}T${clock}:00-03:00`;
const minuteOf = (clock: string) => minutesAfterMidnightOf(NIGHT, new Date(afterMidnight(clock)));
const { carts: planned } = programOf({ roll: 500 }, oneOven);

function delayAt(clock: string, floor: NightFloor, stage: "picked" | "produced" = "picked") {
  return nightDelay(
    { stage, deliveryDates: [NEXT_DAY] },
    cartsOnTheFloor(planned, floor, oneOven),
    oneOven,
    floor,
    minuteOf(clock),
  );
}

const firstOnTime = floorWith({ 1: afterMidnight("00:10") });

describe("nightDelay", () => {
  it("says nothing before the first rack leaves the oven, nor after the count", () => {
    expect(delayAt("04:00", floorWith({}))).toEqual({ cart: null, routes: [] });
    expect(delayAt("04:00", firstOnTime, "produced")).toEqual({ cart: null, routes: [] });
  });

  it("compares the next rack with the clock from ten minutes on", () => {
    expect(planned[1]?.outAt).toBe(minuteOf("00:40"));
    expect(delayAt("00:49", firstOnTime).cart).toBeNull();
    expect(delayAt("01:05", firstOnTime)).toEqual({ cart: { number: 2, minutes: 25 }, routes: [] });
  });

  it("warns about the route when the racks that follow no longer have the time to spare", () => {
    expect(delayAt("01:30", firstOnTime)).toMatchObject({
      cart: { number: 2, minutes: 50 },
      routes: [{ route: { id: "early" }, minutes: 20 }],
    });
  });

  it("keeps the delay of the oven apart from a rack that another one passed", () => {
    const passed = floorWith({ 2: afterMidnight("00:40") });
    expect(delayAt("01:00", passed)).toEqual({ cart: { number: 1, minutes: 50 }, routes: [] });
  });

  it("remembers the hour of what left the oven late, until it is packed", () => {
    const baked = { 1: "00:10", 2: "00:40", 3: "01:10", 4: "01:40", 5: "03:00" };
    const late = Object.fromEntries(Object.entries(baked).map(([cart, clock]) => [cart, afterMidnight(clock)]));
    expect(delayAt("03:05", floorWith(late)).routes).toMatchObject([{ minutes: 20 }]);
    const packed = { 5: afterMidnight("03:40") };
    expect(delayAt("03:45", floorWith(late, packed)).routes).toEqual([]);
  });

  it("adds the stops, and forgets a route that already left", () => {
    const startedAt = afterMidnight("00:00");
    const stop = { id: "stop", area: "oven", oven: null, cause: "power", startedAt, minutes: 60 } as const;
    const stopped = { ...floorWith({}), stops: [stop] };
    expect(delayAt("00:00", stopped)).toMatchObject({ cart: null, routes: [{ minutes: 30 }] });
    const departures = [{ routeId: "early", deliveryDate: NEXT_DAY, driver: "", at: afterMidnight("00:00") }];
    expect(delayAt("00:00", { ...stopped, departures }).routes).toEqual([]);
  });
});

describe("coolingCarts", () => {
  const coolingAt = (clock: string, floor: NightFloor) =>
    coolingCarts(cartsOnTheFloor(planned, floor, oneOven), oneOven, minuteOf(clock));

  it("counts the racks between the oven and the bag, and how long the oldest waits", () => {
    const baked = { 1: afterMidnight("00:10"), 2: afterMidnight("00:40"), 3: afterMidnight("01:10") };
    const packed = { 1: afterMidnight("01:15") };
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
});
