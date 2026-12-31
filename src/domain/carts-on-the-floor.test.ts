import { describe, expect, it } from "vitest";
import { cartPassedOver, cartsOnTheFloor } from "./carts-on-the-floor";
import type { NightFloor } from "./night-floor";
import type { Plant } from "./plant";
import { floorWith, oneOven, programOf } from "./test-plant";

const AT_NIGHT = "2026-08-13T00:10:00-03:00";

function passedOver(passing: number, floor: NightFloor, plant: Plant = oneOven): number | undefined {
  const carts = cartsOnTheFloor(programOf({ roll: 500 }, plant).carts, floor, plant);
  const entry = carts.find(({ cart }) => cart.number === passing);
  return entry && cartPassedOver(carts, entry)?.cart.number;
}

describe("cartsOnTheFloor", () => {
  it("counts the hour of each reading from the midnight before the night", () => {
    const [first, second] = cartsOnTheFloor(
      programOf({ roll: 200 }, oneOven).carts,
      floorWith({ 1: AT_NIGHT }),
      oneOven,
    );
    expect(first?.bakedAt).toBe(24 * 60 + 10);
    expect(second?.bakedAt).toBeNull();
  });
});

describe("cartPassedOver", () => {
  it("names the first rack that should have left the oven before this one goes in", () => {
    expect(passedOver(5, floorWith({}))).toBe(1);
    expect(passedOver(5, floorWith({ 1: AT_NIGHT }))).toBe(2);
    expect(passedOver(1, floorWith({}))).toBeUndefined();
  });

  it("does not ask again about a rack that another one already passed", () => {
    expect(passedOver(4, floorWith({ 3: AT_NIGHT }))).toBeUndefined();
  });

  it("lets the two racks that bake together leave in any order", () => {
    const twoOvens = { ...oneOven, ovens: 2 };
    expect(passedOver(2, floorWith({}), twoOvens)).toBeUndefined();
    expect(passedOver(3, floorWith({}), twoOvens)).toBe(1);
  });

  it("forgets a rack that was lost", () => {
    const loss = { id: "loss", productId: "roll", units: 100, cause: "burned", destination: "discard" } as const;
    expect(passedOver(2, { ...floorWith({}), losses: [{ ...loss, cartNumber: 1 }] })).toBeUndefined();
  });
});
