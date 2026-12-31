import { describe, expect, it } from "vitest";
import { cartLeftBehind, cartPassedOver, cartsOnTheFloor, isInTheCold, stageOf } from "./carts-on-the-floor";
import type { NightFloor, NightStop } from "./night-floor";
import type { Plant } from "./plant";
import { floorWith, oneOven, programOf, rollBaking } from "./test-plant";
import { doughsAtNoon, floorOf, minuteAt, momentAt, rackWith } from "./test-racks";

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

describe("a stop of the oven", () => {
  const stopOf = (change: Partial<NightStop>): NightStop => ({
    id: "stop",
    area: "oven",
    oven: null,
    cause: "power",
    startedAt: momentAt("00:20"),
    minutes: 45,
    ...change,
  });
  const racksAfter = (stop: NightStop, floor = floorOf([]), plant: Plant = oneOven, clock = "00:50") =>
    cartsOnTheFloor(programOf({ roll: 500 }, plant).carts, { ...floor, stops: [stop] }, plant, minuteAt(clock));
  const delaysOf = (racks: ReturnType<typeof racksAfter>) => racks.map(({ delayMinutes }) => delayMinutes);

  it("moves only the racks that were not baked yet, and their hour to leave the cold", () => {
    expect(delaysOf(racksAfter(stopOf({})))).toEqual([0, 45, 45, 45, 45]);
    const twoBaked = floorOf([rackWith(1, { baked: "00:10" }), rackWith(2, { baked: "00:40" })]);
    const racks = racksAfter(stopOf({}), twoBaked);
    expect(delaysOf(racks)).toEqual([0, 0, 45, 45, 45]);
    expect(racks[2]?.plan.outOfTheColdAt).toBe(minuteAt("23:20"));
    expect(racks[2]?.cart.outOfTheColdAt).toBe(minuteAt("00:05"));
  });

  it("counts until now while nobody closes it", () => {
    const open = stopOf({ minutes: null });
    expect(delaysOf(racksAfter(open))).toEqual([0, 30, 30, 30, 30]);
    expect(delaysOf(racksAfter(open, floorOf([]), oneOven, "01:20"))).toEqual([0, 60, 60, 60, 60]);
  });

  it("gives the racks of the stopped oven to the other one", () => {
    const secondOven = stopOf({ oven: 2, startedAt: momentAt("00:50"), minutes: 60 });
    expect(delaysOf(racksAfter(secondOven, floorOf([]), { ...oneOven, ovens: 2 }))).toEqual([0, 30, 30, 30, 30]);
  });

  it("does not move the racks when it is the packing that stops", () => {
    expect(delaysOf(racksAfter(stopOf({ area: "packing" })))).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("where a rack is", () => {
  const racksOf = (floor: NightFloor, plant: Plant = oneOven) =>
    cartsOnTheFloor(programOf({ roll: 500 }, plant).carts, floor, plant);

  it("follows each rack from its dough to the bag", () => {
    const racks = racksOf(
      floorOf([
        rackWith(1, { dough: "12:00", leftCold: "22:20", baked: "00:10", packed: "01:10" }),
        rackWith(2, { dough: "12:00", leftCold: "22:50", baked: "00:40" }),
        rackWith(3, { dough: "12:00", leftCold: "23:20" }),
        rackWith(4, { dough: "12:00" }),
      ]),
    );
    expect(racks.map(stageOf)).toEqual(["packed", "cooling", "toBake", "inTheCold", "toMake"]);
    expect(racks.map(isInTheCold)).toEqual([false, false, false, true, false]);
  });

  it("keeps out of the cold a dough that was refused, and by the oven a bread that was refused", () => {
    const at = momentAt("00:10");
    const [first, second] = racksOf(
      floorOf([
        { cartNumber: 1, readings: [{ step: "dough", celsius: 30, at }] },
        {
          cartNumber: 2,
          readings: [
            { step: "dough", celsius: 23, at },
            { step: "baked", celsius: 90, at },
          ],
        },
      ]),
    );
    expect([first, second].map((rack) => rack && stageOf(rack))).toEqual(["toMake", "toBake"]);
    expect([first, second].map((rack) => rack && isInTheCold(rack))).toEqual([false, false]);
  });

  it("is nowhere after the rack was lost whole", () => {
    const loss = { id: "loss", productId: "roll", units: 100, cause: "dough", destination: "discard" } as const;
    const [lost, next] = racksOf(floorOf(doughsAtNoon(2), { losses: [{ ...loss, cartNumber: 1 }] }));
    expect(lost && [stageOf(lost), isInTheCold(lost)]).toEqual([null, false]);
    expect(next && [stageOf(next), isInTheCold(next)]).toEqual(["inTheCold", true]);
  });

  it("starts by the oven for a bread that does not rest in the cold", () => {
    const straightToTheOven = { ...oneOven, baking: { roll: { ...rollBaking, restsInTheCold: false } } };
    const [first] = racksOf(floorOf([]), straightToTheOven);
    expect(first && [stageOf(first), isInTheCold(first)]).toEqual(["toBake", false]);
  });
});

describe("cartLeftBehind", () => {
  const leftBehindBy = (floor: NightFloor, plant: Plant = oneOven) => {
    const racks = cartsOnTheFloor(programOf({ roll: 500 }, plant).carts, floor, plant);
    return racks.map((rack) => cartLeftBehind(rack, racks));
  };
  const thirdBeforeSecond = floorWith({ 1: momentAt("00:10"), 3: momentAt("00:40"), 2: momentAt("01:10") });

  it("names the rack that should have been baked before, and was baked after", () => {
    expect(leftBehindBy(thirdBeforeSecond)).toEqual([null, null, 2, null, null]);
  });

  it("names nobody when the other rack never reached the oven or was lost", () => {
    expect(leftBehindBy(floorWith({ 3: momentAt("00:40") }))).toEqual([null, null, null, null, null]);
    const loss = { id: "loss", productId: "roll", units: 100, cause: "burned", destination: "discard" } as const;
    const secondLost = { ...thirdBeforeSecond, losses: [{ ...loss, cartNumber: 2 }] };
    expect(leftBehindBy(secondLost)).toEqual([null, null, null, null, null]);
  });

  it("does not compare the racks that bake together", () => {
    const secondFirst = floorWith({ 2: momentAt("01:10"), 1: momentAt("01:12") });
    expect(leftBehindBy(secondFirst, { ...oneOven, ovens: 2 })).toEqual([null, null, null, null, null]);
  });
});
