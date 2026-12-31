import { describe, expect, it } from "vitest";
import type { BakeNight } from "./bake-nights";
import { doughPlan } from "./dough-plan";
import { isBeyond, isTight, nightCapacity, nightsThatDoNotFit, piecesPerHour, tightest } from "./night-capacity";
import type { Plant } from "./plant";
import { nightOn } from "./test-night";
import { breadOf, oneOven, programOf, rollBaking } from "./test-plant";

function capacityOf(units: Record<string, number>, plant: Plant = oneOven) {
  const { carts } = programOf(units, plant);
  return nightCapacity(carts, doughPlan(carts, Object.keys(units).map(breadOf), plant), plant);
}

function amountsOf(units: Record<string, number>, plant?: Plant) {
  return Object.fromEntries(
    capacityOf(units, plant).map(({ resource, needed, available }) => [resource, [needed, available]]),
  );
}

describe("nightCapacity", () => {
  it("compares what each part of the night needs with what it has", () => {
    expect(amountsOf({ roll: 300 })).toEqual({
      mixer: [45, 260],
      shaping: [9, 260],
      carts: [3, 40],
      "cold-room": [3, 40],
      oven: [90, 480],
      racks: [3, 20],
      packing: [8, 120],
    });
  });

  it("frees a cooling rack when its bread is packed", () => {
    expect(amountsOf({ roll: 600 })).toMatchObject({ carts: [6, 40], racks: [3, 20] });
  });

  it("divides the minutes of baking between the ovens", () => {
    expect(amountsOf({ roll: 300 }, { ...oneOven, ovens: 2 })).toMatchObject({ oven: [45, 480] });
  });

  it("leaves out of the cold room, and of the hours before it, the bread that does not rest", () => {
    const plant = { ...oneOven, baking: { roll: rollBaking, toast: { ...rollBaking, restsInTheCold: false } } };
    expect(amountsOf({ roll: 200, toast: 100 }, plant)).toMatchObject({
      mixer: [30, 230],
      shaping: [6, 230],
      carts: [3, 40],
      "cold-room": [2, 40],
    });
    expect(amountsOf({ toast: 100 }, plant)).toMatchObject({ mixer: [15, 1_070], "cold-room": [0, 40] });
  });

  it("needs nothing on a night without racks", () => {
    expect(capacityOf({ roll: 0 })).toEqual([]);
    expect(tightest([])).toBeNull();
  });
});

describe("the part closest to its limit", () => {
  const fullestWith = (coolingRacks: number) => tightest(capacityOf({ roll: 300 }, { ...oneOven, coolingRacks }));

  it("is the one with the largest share in use, not the one that needs the largest number", () => {
    expect(fullestWith(20)).toMatchObject({ resource: "oven", share: 0.1875 });
    expect(fullestWith(4)).toMatchObject({ resource: "racks", share: 0.75 });
  });

  it("is almost full from 90%, and beyond only when it needs more than it has", () => {
    expect(isTight({ share: 35 / 40 })).toBe(false);
    expect(isTight({ share: 36 / 40 })).toBe(true);
    expect(isBeyond({ share: 40 / 40 })).toBe(false);
    expect(isBeyond({ share: 41 / 40 })).toBe(true);
  });
});

describe("piecesPerHour", () => {
  it("counts the change of the racks and every oven, and rounds to ten pieces", () => {
    const { carts } = programOf({ roll: 300 }, oneOven);
    expect(piecesPerHour(carts, oneOven)).toBe(200);
    expect(piecesPerHour(carts, { ...oneOven, ovens: 2 })).toBe(400);
    expect(piecesPerHour(carts, { ...oneOven, changeMinutes: 15 })).toBe(170);
    expect(piecesPerHour([], oneOven)).toBe(0);
  });
});

describe("nightsThatDoNotFit", () => {
  const nightWith = (productionDate: string, regular: number, booked: number): BakeNight => ({
    ...nightOn(productionDate),
    units: regular,
    regular: [{ productId: "roll", units: regular }],
    booked: [{ productId: "roll", units: booked }],
    deliveries: [],
    isAdjusted: false,
  });
  const nights = [nightWith("2026-08-12", 1_590, 10), nightWith("2026-08-13", 1_590, 20)];
  const missingIn = (plant: Plant) => nightsThatDoNotFit(nights, [breadOf("roll")], plant);

  it("bakes the special orders on the same racks, and names only the night that goes over the hours of the oven", () => {
    expect(missingIn(oneOven)).toEqual([{ productionDate: "2026-08-13", missingCarts: 0, missingMinutes: 30 }]);
  });

  it("counts the racks that are missing, also when the ovens have time", () => {
    expect(missingIn({ ...oneOven, carts: 16, ovens: 2 })).toEqual([
      { productionDate: "2026-08-13", missingCarts: 1, missingMinutes: 0 },
    ]);
  });
});
