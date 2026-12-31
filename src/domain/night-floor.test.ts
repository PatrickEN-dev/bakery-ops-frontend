import { describe, expect, it } from "vitest";
import {
  badColdRoom,
  destinationsFor,
  heldCarts,
  isAbovePossible,
  isBlocked,
  isColdEnough,
  LOSS_CAUSES,
  LOSS_DESTINATIONS,
  stoppedMinutesAfter,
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
    expect([2, 3, 5, 6].map(isColdEnough)).toEqual([false, true, true, false]);
  });

  it("is judged by its last reading only", () => {
    const warm = { celsius: 8, at: "2026-08-12T20:00:00-03:00" };
    const good = { celsius: 4, at: "2026-08-12T21:00:00-03:00" };
    expect(badColdRoom({ coldRoom: [] })).toBeNull();
    expect(badColdRoom({ coldRoom: [good, warm] })).toBe(warm);
    expect(badColdRoom({ coldRoom: [warm, good] })).toBeNull();
  });
});

describe("a stop of the oven", () => {
  const TEN_AT_NIGHT = 22 * 60;
  const minutesOf = (clock: string, minutes: number | null) =>
    stoppedMinutesAfter(TEN_AT_NIGHT, {
      productionDate: "2026-08-12",
      stops: [{ id: "stop", cause: "power", startedAt: `2026-08-${clock}:00-03:00`, minutes }],
    });

  it("only delays the night by the minutes after the oven starts", () => {
    expect(minutesOf("12T12:00", 60)).toBe(0);
    expect(minutesOf("12T21:30", 45)).toBe(15);
    expect(minutesOf("13T00:30", 45)).toBe(45);
    expect(minutesOf("13T00:30", null)).toBe(0);
  });
});

describe("a temperature that a bread cannot have", () => {
  it("is above 100 °C in the middle of the bread, and only there", () => {
    expect(isAbovePossible({ step: "baked", celsius: 101 })).toBe(true);
    expect(isAbovePossible({ step: "baked", celsius: 100 })).toBe(false);
    expect(isAbovePossible({ step: "dough", celsius: 101 })).toBe(false);
  });
});
