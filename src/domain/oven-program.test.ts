import { describe, expect, it } from "vitest";
import { minutesAfterMidnightOf } from "./calendar";
import type { NightStop, StopSpan } from "./night-floor";
import { cartsAfterStops, cartsNeeded, lateRoutes, missingCarts, ovenProgram } from "./oven-program";
import { momentOfNight } from "./past-night";
import { breadOf, NIGHT, oneOven, programOf, rollBaking } from "./test-plant";

describe("ovenProgram", () => {
  it("counts back the cooling time of each bread, so a loaf goes before a roll of the same route", () => {
    const plant = { ...oneOven, baking: { roll: rollBaking, loaf: { ...rollBaking, coolingMinutes: 120 } } };
    const { carts } = programOf({ roll: 100, loaf: 100 }, plant);
    expect(carts.map(({ productId, neededAt }) => [productId, neededAt])).toEqual([
      ["loaf", 1_540],
      ["roll", 1_600],
    ]);
  });

  it("tells the oven of each rack", () => {
    const { carts } = programOf({ roll: 400 }, { ...oneOven, ovens: 2 });
    expect(carts.map(({ oven }) => oven)).toEqual([1, 2, 1, 2]);
  });
});

describe("the hour the oven closes", () => {
  it("makes the bread of tonight leave the oven before it", () => {
    const usual = programOf({ roll: 300 }, oneOven);
    const closed = programOf({ roll: 300 }, { ...oneOven, ovenUntil: 1_500 });
    expect(usual.endsAt).toBeGreaterThan(1_500);
    expect(closed.endsAt).toBeLessThanOrEqual(1_500);
    expect(closed.missingMinutes).toBe(0);
  });

  it("says how much is missing when the bread of tonight does not fit", () => {
    expect(programOf({ roll: 300 }, { ...oneOven, ovenUntil: 1_260 }).missingMinutes).toBe(20);
  });
});

describe("missingCarts", () => {
  it("counts the racks that the bakery does not have", () => {
    const program = programOf({ roll: 500 }, oneOven);
    expect(missingCarts(program, { carts: 5 })).toBe(0);
    expect(missingCarts(program, { carts: 3 })).toBe(2);
  });
});

describe("the hottest bread of a route", () => {
  const plant = {
    ...oneOven,
    baking: { loaf: { ...rollBaking, celsius: 180, coolingMinutes: 120 }, roll: { ...rollBaking, celsius: 220 } },
  };
  const racksOf = (units: Record<string, number>, ovenUntil: number) =>
    programOf(units, { ...plant, ovenUntil }).carts.map(({ productId, inAt }) => [productId, inAt]);

  it("waits when going first would start the night earlier", () => {
    expect(racksOf({ loaf: 100, roll: 100 }, 1_680)).toEqual([
      ["loaf", 1_490],
      ["roll", 1_520],
    ]);
  });

  it("goes first when the hour that the oven closes already decides the start", () => {
    expect(racksOf({ loaf: 100, roll: 100 }, 1_400)).toEqual([
      ["roll", 1_350],
      ["loaf", 1_380],
    ]);
  });

  it("does not go first when a full night would then make the other bread late", () => {
    const { carts, startsAt, missingMinutes } = programOf({ loaf: 200, roll: 1_100 }, plant);
    expect(startsAt).toBe(1_200);
    expect(carts.slice(0, 3).map(({ productId }) => productId)).toEqual(["loaf", "loaf", "roll"]);
    expect(missingMinutes).toBe(0);
  });
});

describe("cartsAfterStops", () => {
  const twoOvens = { ...oneOven, ovens: 2 };
  const { carts } = programOf({ roll: 400 }, twoOvens);
  const after = (...stops: StopSpan[]) =>
    cartsAfterStops(carts, twoOvens, stops).map(({ oven, inAt, outAt }) => [oven, inAt, outAt]);

  it("keeps the plan while nothing stops", () => {
    expect(after()).toEqual([
      [1, 1_520, 1_540],
      [2, 1_520, 1_540],
      [1, 1_550, 1_570],
      [2, 1_550, 1_570],
    ]);
  });

  it("gives the racks of the oven that stopped to the other one", () => {
    expect(after({ oven: 1, from: 1_500, to: 1_580 })).toEqual([
      [2, 1_520, 1_540],
      [2, 1_550, 1_570],
      [1, 1_580, 1_600],
      [2, 1_580, 1_600],
    ]);
  });

  it("counts once the time that two stops of the same oven share", () => {
    expect(after({ oven: null, from: 1_525, to: 1_545 }, { oven: 1, from: 1_530, to: 1_545 })).toEqual([
      [1, 1_520, 1_560],
      [2, 1_520, 1_560],
      [1, 1_570, 1_590],
      [2, 1_570, 1_590],
    ]);
  });

  it("makes every rack wait when all the ovens stop, also in the cold room", () => {
    const stop = { oven: null, from: 1_500, to: 1_580 };
    expect(after(stop)).toEqual([
      [1, 1_580, 1_600],
      [2, 1_580, 1_600],
      [1, 1_610, 1_630],
      [2, 1_610, 1_630],
    ]);
    expect(cartsAfterStops(carts, twoOvens, [stop])[0]?.outOfTheColdAt).toBe(1_490);
  });

  it("keeps the rack that is inside for as long as its oven stops", () => {
    expect(after({ oven: 1, from: 1_530, to: 1_560 })).toEqual([
      [1, 1_520, 1_570],
      [2, 1_520, 1_540],
      [2, 1_550, 1_570],
      [1, 1_580, 1_600],
    ]);
  });
});

describe("a stop that nobody closed", () => {
  it("counts until now", () => {
    const orders = [{ customerId: "market", productId: "roll", units: 300, originalUnits: 300 }];
    const startedAt = momentOfNight(NIGHT, 1_490);
    const stop: NightStop = { id: "stop", area: "oven", oven: null, cause: "power", startedAt, minutes: null };
    const missingAt = (clock: string) =>
      ovenProgram(
        { deliveryDates: ["2026-08-13"], orders },
        [breadOf("roll")],
        oneOven,
        { productionDate: NIGHT, stops: [stop] },
        minutesAfterMidnightOf(NIGHT, new Date(`2026-08-13T${clock}:00-03:00`)),
      ).missingMinutes;
    expect(missingAt("01:00")).toBe(0);
    expect(missingAt("01:50")).toBe(30);
  });
});

describe("lateRoutes", () => {
  const plant = { ...oneOven, routes: [...oneOven.routes, { id: "late", leavesAt: 1_750, customerIds: ["school"] }] };
  const orders = [
    { productId: "roll", customerId: "market", units: 60, originalUnits: 60 },
    { productId: "roll", customerId: "school", units: 40, originalUnits: 40 },
  ];
  const { carts } = ovenProgram({ orders, deliveryDates: ["2026-08-13"] }, [breadOf("roll")], plant);
  const lateBy = (minutes: number) =>
    lateRoutes(
      carts.map((cart) => ({ ...cart, outAt: cart.neededAt + minutes })),
      plant,
    ).map(({ route, minutes: late }) => [route.id, late]);

  it("names each route of a shared rack, by the hour that it leaves", () => {
    expect(carts).toHaveLength(1);
    expect(lateBy(0)).toEqual([]);
    expect(lateBy(40)).toEqual([["early", 40]]);
    expect(lateBy(55)).toEqual([
      ["early", 55],
      ["late", 15],
    ]);
  });
});

describe("cartsNeeded", () => {
  it("adds the units of each bread before filling its racks, and never mixes two breads", () => {
    const quantities = [
      { productId: "roll", units: 60 },
      { productId: "roll", units: 40 },
      { productId: "loaf", units: 101 },
    ];
    const plant = { ...oneOven, baking: { roll: rollBaking, loaf: rollBaking } };
    expect(cartsNeeded(quantities, [breadOf("roll"), breadOf("loaf")], plant)).toBe(3);
  });

  it("needs no rack for what does not go to the oven", () => {
    const croquette = { ...breadOf("croquette"), kind: "savory" as const };
    expect(cartsNeeded([{ productId: "croquette", units: 500 }], [croquette], oneOven)).toBe(0);
  });
});
