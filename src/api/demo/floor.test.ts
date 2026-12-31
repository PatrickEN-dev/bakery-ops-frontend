import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { BreadLoss, NightStop } from "@/domain/night-floor";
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

describe("the rooms", () => {
  const celsiusOfTheNight = async () => (await api.getNightFloor()).rooms.map(({ celsius }) => celsius);
  const coldRoomAt = (celsius: number) => ({ ...night, readings: [{ room: "cold-room" as const, celsius }] });

  it("keeps each temperature with its hour, and undoes only the last one", async () => {
    await pickTheIngredients();
    await api.recordRooms(coldRoomAt(8));
    await api.recordRooms(coldRoomAt(4.5));
    const last = { room: "cold-room", celsius: 4.5, at: `${WEDNESDAY_BAKE}T15:00:00.000Z` };
    expect((await api.getNightFloor()).rooms.at(-1)).toEqual(last);
    const stale = api.undoRooms({ ...night, count: 1, readings: 1 });
    await expect(stale).rejects.toMatchObject({ code: "stale-values" });
    await api.undoRooms({ ...night, count: 1, readings: 2 });
    expect(await celsiusOfTheNight()).toEqual([8]);
  });

  it("refuses what is not a temperature, and a night that did not start", async () => {
    await expect(api.recordRooms(coldRoomAt(4))).rejects.toMatchObject({ code: "stage-out-of-order" });
    await pickTheIngredients();
    await expect(api.recordRooms(coldRoomAt(4.55))).rejects.toMatchObject({ code: "invalid-number" });
    const nothing = api.undoRooms({ ...night, count: 1, readings: 0 });
    await expect(nothing).rejects.toMatchObject({ code: "stale-values" });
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
    const change = { celsius: 200, coolingMinutes: 150, coldRestHours: 14 };
    const after = { ...before, coolingRacks: 18, baking: loafWith(before, change) };
    await api.savePlant({ before, after });
    expect(await api.getPlant()).toEqual(after);
  });

  it("refuses an oven without heat and a rest of more than 24 hours", async () => {
    const before = await api.getPlant();
    const cold = { ...before, baking: loafWith(before, { celsius: 0 }) };
    await expect(api.savePlant({ before, after: cold })).rejects.toMatchObject({ code: "incomplete-item" });
    const long = { ...before, baking: loafWith(before, { coldRestHours: 25 }) };
    await expect(api.savePlant({ before, after: long })).rejects.toMatchObject({ code: "invalid-number" });
  });
});

describe("what does not exist", () => {
  const loss: BreadLoss = {
    id: "loss-1",
    productId: "white-loaf",
    units: 10,
    cause: "crushed",
    destination: "loose",
    cartNumber: 1,
  };
  const stop: NightStop = {
    id: "stop-1",
    area: "oven",
    oven: null,
    cause: "power",
    startedAt: `${WEDNESDAY_BAKE}T15:00:00.000Z`,
    minutes: null,
  };

  it.each<[string, object, string]>([
    ["a rack", { cartNumber: 999 }, "unknown-item"],
    ["bread that is not on the rack", { productId: "french-roll" }, "unknown-item"],
    ["more bread than the rack holds", { units: 121 }, "invalid-number"],
    ["a cause", { cause: "moon" }, "unknown-item"],
  ])("is refused in a loss: %s", async (_, change, code) => {
    await pickTheIngredients();
    const after = Object.assign({ ...loss }, change);
    await expect(api.saveBreadLoss({ ...night, before: null, after })).rejects.toMatchObject({ code });
    expect((await api.getNightFloor()).losses).toEqual([]);
  });

  it.each<[string, object]>([
    ["a cause", { cause: "moon" }],
    ["a cause of another place", { cause: "no-bread" }],
    ["an oven", { oven: 9 }],
    ["an hour", { startedAt: "soon" }],
  ])("is refused in a stop: %s", async (_, change) => {
    await pickTheIngredients();
    const after = Object.assign({ ...stop }, change);
    await expect(api.saveStop({ ...night, before: null, after })).rejects.toMatchObject({ code: "unknown-item" });
    expect((await api.getNightFloor()).stops).toEqual([]);
  });

  it("is refused while the oven is already stopped", async () => {
    await pickTheIngredients();
    await api.saveStop({ ...night, before: null, after: stop });
    const another = api.saveStop({ ...night, before: null, after: { ...stop, id: "stop-2" } });
    await expect(another).rejects.toMatchObject({ code: "stale-values" });
    await api.saveStop({ ...night, before: stop, after: { ...stop, minutes: 20 } });
    expect((await api.getNightFloor()).stops).toEqual([{ ...stop, minutes: 20 }]);
  });

  const program = {
    unitsPerCart: 100,
    minutes: 15,
    celsius: 180,
    steamSeconds: 0,
    coolingMinutes: 60,
    restsInTheCold: true,
    coldRestHours: 8,
    warmUpMinutes: 90,
  };

  it.each<[string, Partial<Plant>, string]>([
    ["an hour before the night", { pickupAt: -5 }, "invalid-number"],
    ["part of a minute", { ovenUntil: 1_800.5 }, "invalid-number"],
    ["the heat of a mixer that is not a number", { mixerFriction: Number.NaN }, "invalid-number"],
    [
      "the shelf life of a product, which belongs to the catalog",
      { shelfLifeDays: { "white-loaf": 3 } },
      "unknown-item",
    ],
    ["an oven program for an unknown product", { baking: { moon: program } }, "unknown-item"],
  ])("is refused in the ovens: %s", async (_, change, code) => {
    const before = await api.getPlant();
    await expect(api.savePlant({ before, after: { ...before, ...change } })).rejects.toMatchObject({ code });
    expect(await api.getPlant()).toEqual(before);
  });
});
