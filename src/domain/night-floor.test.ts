import { describe, expect, it } from "vitest";
import {
  destinationsFor,
  heldCarts,
  isBlocked,
  LOSS_CAUSES,
  LOSS_DESTINATIONS,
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
