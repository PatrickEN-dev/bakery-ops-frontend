import { describe, expect, it } from "vitest";
import { inTheColdBy } from "./dough-plan";
import { nightStart } from "./night-start";
import { breadOf, oneOven, programOf, rollBaking } from "./test-plant";

const startOf = (units: Record<string, number>, plant = oneOven) =>
  nightStart(programOf(units, plant), Object.keys(units).map(breadOf), plant);

describe("nightStart", () => {
  it("counts back the rest in the cold and the mixer from the first rack, and the heating from the oven", () => {
    const program = programOf({ roll: 500 }, oneOven);
    expect(program.startsAt).toBe(1_430);
    expect(program.carts.map(inTheColdBy)).toEqual([620, 650, 680, 710, 740]);
    expect(startOf({ roll: 500 })).toEqual({ firstDoughAt: 605, ovenOnAt: 1_390 });
  });

  it("starts earlier when the mixer is slower than the oven", () => {
    expect(startOf({ roll: 500 }, { ...oneOven, mixingMinutes: 40 })?.firstDoughAt).toBe(740 - 5 * 40);
  });

  it("gives a dough the minutes of its recipe when they are more than those of the mixer", () => {
    const slow = { ...breadOf("roll"), recipe: { ...breadOf("roll").recipe, mixingMinutes: 40 } };
    const doughOf = (product: typeof slow) =>
      nightStart(programOf({ roll: 500 }, oneOven), [product], oneOven)?.firstDoughAt;
    expect(doughOf(slow)).toBe(740 - 5 * 40);
    expect(doughOf({ ...slow, recipe: { ...slow.recipe, mixingMinutes: 5 } })).toBe(605);
  });

  it("mixes just before the oven what does not rest in the cold", () => {
    const plant = { ...oneOven, baking: { cheese: { ...rollBaking, restsInTheCold: false } } };
    const { startsAt } = programOf({ cheese: 100 }, plant);
    expect(startOf({ cheese: 100 }, plant)?.firstDoughAt).toBe(startsAt - 15);
  });

  it("has nothing to start on a night without bread", () => {
    expect(startOf({ roll: 0 })).toBeNull();
  });
});
