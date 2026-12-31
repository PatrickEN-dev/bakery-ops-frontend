import { describe, expect, it } from "vitest";
import {
  badRooms,
  destinationsFor,
  heldCarts,
  isAbovePossible,
  isBlocked,
  isRoomRight,
  LOSS_CAUSES,
  LOSS_DESTINATIONS,
  ovenStopSpans,
  USUAL_DESTINATION,
  type BreadLoss,
  type CartStep,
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

describe("a temperature that a bread cannot have", () => {
  it("is above 100 °C in the middle of the bread, and only there", () => {
    expect(isAbovePossible({ step: "baked", celsius: 101 })).toBe(true);
    expect(isAbovePossible({ step: "baked", celsius: 100 })).toBe(false);
    expect(isAbovePossible({ step: "dough", celsius: 101 })).toBe(false);
  });
});
