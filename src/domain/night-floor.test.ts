import { describe, expect, it } from "vitest";
import {
  badRooms,
  causesOfStop,
  destinationsFor,
  heldCarts,
  isAbovePossible,
  isBlocked,
  isRoomRight,
  lastReadingOf,
  LOSS_CAUSES,
  LOSS_DESTINATIONS,
  ovenStoppedMinutes,
  ovenStopSpans,
  STOP_AREAS,
  USUAL_DESTINATION,
  type BreadLoss,
  type CartStep,
  type NightStop,
} from "./night-floor";

const cart = { number: 1, units: 480, baking: { restsInTheCold: true } };
const measured = (step: CartStep, celsius: number) => ({ step, celsius, at: "2026-08-13T04:00:00Z" });
const lostUnits = (units: number): BreadLoss => ({
  id: "loss",
  productId: "roll",
  units,
  cause: "suspect",
  destination: "held",
  cartNumber: 1,
});

describe("where lost bread may go", () => {
  it("throws away or keeps apart what may be contaminated", () => {
    expect(destinationsFor("suspect")).toEqual(["discard", "held"]);
  });

  it.each(["dough", "overproofed"] as const)("never sells nor gives away bread lost as %s", (cause) => {
    expect(destinationsFor(cause)).toEqual(["discard", "crumbs", "held"]);
  });

  it("leaves every destination open to bread that is only ugly", () => {
    expect(destinationsFor("crushed")).toEqual(LOSS_DESTINATIONS);
  });

  it.each(LOSS_CAUSES)("suggests a destination that %s accepts", (cause) => {
    expect(destinationsFor(cause)).toContain(USUAL_DESTINATION[cause]);
  });
});

describe("racks that stopped", () => {
  it("holds a rack only while its last temperature is out of the range", () => {
    const hot = measured("packed", 48);
    const readings = [measured("dough", 23), measured("baked", 97), hot];
    expect(heldCarts([cart], { carts: [{ cartNumber: 1, readings }], losses: [] })).toEqual([
      { cartNumber: 1, reading: hot },
    ]);
    const cooled = [...readings, measured("packed", 31)];
    expect(heldCarts([cart], { carts: [{ cartNumber: 1, readings: cooled }], losses: [] })).toEqual([]);
  });

  it("asks nothing when nothing was measured", () => {
    expect(heldCarts([cart], { carts: [], losses: [] })).toEqual([]);
  });

  it("lets go of a rack that was lost whole", () => {
    const carts = [{ cartNumber: 1, readings: [measured("dough", 30)] }];
    expect(heldCarts([cart], { carts, losses: [lostUnits(480)] })).toEqual([]);
    expect(heldCarts([cart], { carts, losses: [lostUnits(100)] })).toHaveLength(1);
  });
});

describe("blocked bread", () => {
  it("stays blocked until somebody decides", () => {
    const loss = lostUnits(480);
    expect(isBlocked(loss)).toBe(true);
    expect(isBlocked({ ...loss, decision: { outcome: "released", at: "2026-08-14T12:00:00Z" } })).toBe(false);
    expect(isBlocked({ ...loss, destination: "discard" })).toBe(false);
  });
});

describe("the cold room", () => {
  it("is right from 3 to 5 °C", () => {
    const isRight = (celsius: number) => isRoomRight({ room: "cold-room", celsius });
    expect([2, 3, 5, 6].map(isRight)).toEqual([false, true, true, false]);
  });

  it("is judged by its last reading only", () => {
    const warm = { room: "cold-room" as const, celsius: 8, at: "2026-08-12T20:00:00-03:00" };
    const good = { room: "cold-room" as const, celsius: 4, at: "2026-08-12T21:00:00-03:00" };
    expect(badRooms({ rooms: [] })).toEqual([]);
    expect(badRooms({ rooms: [good, warm] })).toEqual([warm]);
    expect(badRooms({ rooms: [warm, good] })).toEqual([]);
  });

  it("has a last reading of its own, whatever was written later for the other room", () => {
    const cold = { room: "cold-room" as const, celsius: 4, at: "2026-08-12T20:00:00-03:00" };
    const colder = { ...cold, celsius: 3, at: "2026-08-12T21:00:00-03:00" };
    const proofing = { room: "proofing" as const, celsius: 27, at: "2026-08-12T22:00:00-03:00" };
    expect(lastReadingOf({ rooms: [cold, colder, proofing] }, "cold-room")).toEqual(colder);
    expect(lastReadingOf({ rooms: [cold, colder] }, "proofing")).toBeNull();
  });
});

describe("a stop of the oven", () => {
  const spansOf = (area: "oven" | "dough", minutes: number | null, now: number) =>
    ovenStopSpans(
      {
        productionDate: "2026-08-12",
        stops: [{ id: "stop", area, oven: null, cause: "power", startedAt: "2026-08-12T22:00:00-03:00", minutes }],
      },
      now,
    );

  it("lasts the minutes that were written, or until now while nobody closed it", () => {
    expect(spansOf("oven", 45, 1_400)).toEqual([{ oven: null, from: 1_320, to: 1_365 }]);
    expect(spansOf("oven", null, 1_400)).toEqual([{ oven: null, from: 1_320, to: 1_400 }]);
    expect(spansOf("oven", null, 1_300)).toEqual([{ oven: null, from: 1_320, to: 1_320 }]);
  });

  it("is not a stop of the oven when only the dough stopped", () => {
    expect(spansOf("dough", 45, 1_400)).toEqual([]);
  });
});

describe("the minutes that the oven was stopped", () => {
  const stop = (clock: string, minutes: number | null, place: Partial<NightStop> = {}): NightStop => ({
    id: clock,
    area: "oven",
    oven: null,
    cause: "power",
    startedAt: `2026-08-12T${clock}:00-03:00`,
    minutes,
    ...place,
  });
  const stopped = (...stops: NightStop[]) => ovenStoppedMinutes({ stops });

  it("are added when the stops came one after the other", () => {
    expect(stopped(stop("22:00", 20), stop("22:20", 10), stop("23:00", 5))).toBe(35);
    expect(stopped()).toBe(0);
  });

  it("are counted once when two ovens stopped together, whichever was written first", () => {
    const first = stop("22:00", 30, { oven: 1 });
    const second = stop("22:20", 30, { oven: 2 });
    expect(stopped(first, second)).toBe(50);
    expect(stopped(second, first)).toBe(50);
    expect(stopped(stop("22:00", 60, { oven: 1 }), stop("22:10", 10, { oven: 2 }), stop("22:50", 20))).toBe(70);
  });

  it("leave out the other places, and a stop that nobody closed", () => {
    expect(stopped(stop("22:00", 20, { area: "dough" }), stop("22:00", 40, { area: "packing" }))).toBe(0);
    expect(stopped(stop("22:00", null), stop("22:30", 10))).toBe(10);
  });
});

describe("why a place stopped", () => {
  const placesWith = (cause: NightStop["cause"]) => STOP_AREAS.filter((area) => causesOfStop(area).includes(cause));

  it("offers each place only the causes that can happen there", () => {
    expect(placesWith("no-dough")).toEqual(["oven"]);
    expect(placesWith("no-rack")).toEqual(["oven"]);
    expect(placesWith("no-ingredient")).toEqual(["dough"]);
    expect(placesWith("no-bread")).toEqual(["packing"]);
    expect(placesWith("no-material")).toEqual(["packing"]);
  });

  it.each(["equipment", "power", "other"] as const)("offers %s everywhere", (cause) => {
    expect(placesWith(cause)).toEqual(STOP_AREAS);
  });
});

describe("a temperature that a bread cannot have", () => {
  it("is above 100 °C in the middle of the bread, and only there", () => {
    expect(isAbovePossible({ step: "baked", celsius: 101 })).toBe(true);
    expect(isAbovePossible({ step: "baked", celsius: 100 })).toBe(false);
    expect(isAbovePossible({ step: "dough", celsius: 101 })).toBe(false);
  });
});
