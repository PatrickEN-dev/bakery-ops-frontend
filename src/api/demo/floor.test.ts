import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { Plant } from "@/domain/plant";
import { pickingList } from "@/domain/production-run";
import { openBakery, WEDNESDAY_BAKE } from "./test-bakery";

const night = { productionDate: WEDNESDAY_BAKE };
let api: BakeryApi;

beforeEach(() => {
  api = openBakery().api;
});

async function pickTheIngredients() {
  const [run, catalog] = await Promise.all([api.getProductionRun(), api.getCatalog("en")]);
  await api.confirmPicking({ ...night, picked: pickingList(run.orders, catalog) });
}

describe("the cold room", () => {
  const celsiusOfTheNight = async () => (await api.getNightFloor()).coldRoom.map(({ celsius }) => celsius);

  it("keeps each temperature with its hour, and undoes only the last one", async () => {
    await pickTheIngredients();
    await api.recordColdRoom({ ...night, celsius: 8 });
    await api.recordColdRoom({ ...night, celsius: 4 });
    expect((await api.getNightFloor()).coldRoom.at(-1)).toEqual({ celsius: 4, at: `${WEDNESDAY_BAKE}T15:00:00.000Z` });
    await expect(api.undoColdRoom({ ...night, readings: 1 })).rejects.toMatchObject({ code: "stale-values" });
    await api.undoColdRoom({ ...night, readings: 2 });
    expect(await celsiusOfTheNight()).toEqual([8]);
  });

  it("refuses what is not a temperature, and a night that did not start", async () => {
    await expect(api.recordColdRoom({ ...night, celsius: 4 })).rejects.toMatchObject({ code: "stage-out-of-order" });
    await pickTheIngredients();
    await expect(api.recordColdRoom({ ...night, celsius: 4.5 })).rejects.toMatchObject({ code: "invalid-number" });
    await expect(api.undoColdRoom({ ...night, readings: 0 })).rejects.toMatchObject({ code: "stale-values" });
    expect(await celsiusOfTheNight()).toEqual([]);
  });
});

describe("the ovens", () => {
  const loafWith = ({ baking }: Plant, change: Partial<Plant["baking"][string]>) => {
    const loaf = baking["white-loaf"];
    return loaf ? { ...baking, "white-loaf": { ...loaf, ...change } } : baking;
  };

  it("keeps the program of each bread and the hours before the oven", async () => {
    const before = await api.getPlant();
    const after = { ...before, coldRestHours: 14, baking: loafWith(before, { celsius: 200, coolingMinutes: 150 }) };
    await api.savePlant({ before, after });
    expect(await api.getPlant()).toEqual(after);
  });

  it("refuses an oven without heat and a rest of more than 18 hours", async () => {
    const before = await api.getPlant();
    const cold = { ...before, baking: loafWith(before, { celsius: 0 }) };
    await expect(api.savePlant({ before, after: cold })).rejects.toMatchObject({ code: "incomplete-item" });
    const long = { ...before, coldRestHours: 19 };
    await expect(api.savePlant({ before, after: long })).rejects.toMatchObject({ code: "invalid-number" });
  });
});
