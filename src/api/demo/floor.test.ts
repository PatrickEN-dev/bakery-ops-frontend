import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { BreadLoss, DoughRecord, NightStop } from "@/domain/night-floor";
import { ovenProgram } from "@/domain/oven-program";
import type { Plant } from "@/domain/plant";
import { pickingList, unitsOf } from "@/domain/production-run";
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

  const bothRooms = (coldRoom: number, proofing: number) => ({
    ...night,
    readings: [
      { room: "cold-room" as const, celsius: coldRoom },
      { room: "proofing" as const, celsius: proofing },
    ],
  });

  it("writes both rooms with the same hour, and undoes them together", async () => {
    await pickTheIngredients();
    await api.recordRooms(coldRoomAt(8));
    await api.recordRooms(bothRooms(4, 27.5));
    const at = `${WEDNESDAY_BAKE}T15:00:00.000Z`;
    expect((await api.getNightFloor()).rooms.slice(1)).toEqual([
      { room: "cold-room", celsius: 4, at },
      { room: "proofing", celsius: 27.5, at },
    ]);
    const tooMany = api.undoRooms({ ...night, count: 4, readings: 3 });
    await expect(tooMany).rejects.toMatchObject({ code: "stale-values" });
    await api.undoRooms({ ...night, count: 2, readings: 3 });
    expect(await celsiusOfTheNight()).toEqual([8]);
  });

  it("writes neither room when one of them is wrong", async () => {
    await pickTheIngredients();
    const refusals: [object[], string][] = [
      [[], "incomplete-item"],
      [bothRooms(4, 121).readings, "invalid-number"],
      [bothRooms(4, -1).readings, "invalid-number"],
      [[...coldRoomAt(4).readings, ...coldRoomAt(5).readings], "unknown-item"],
      [[...coldRoomAt(4).readings, { room: "moon", celsius: 27 }], "unknown-item"],
    ];
    for (const [readings, code] of refusals) {
      const wrong: object = { readings };
      const command = Object.assign(coldRoomAt(4), wrong);
      await expect(api.recordRooms(command)).rejects.toMatchObject({ code });
    }
    expect(await celsiusOfTheNight()).toEqual([]);
  });
});

describe("the way out of the cold", () => {
  const cartWith = async (restsInTheCold: boolean) => {
    const [run, { products }, plant] = await Promise.all([
      api.getProductionRun(),
      api.getCatalog("en"),
      api.getPlant(),
    ]);
    const cart = ovenProgram(run, products, plant).carts.find(({ baking }) => baking.restsInTheCold === restsInTheCold);
    return cart?.number ?? 0;
  };

  it("keeps its hour next to the temperatures of the rack, and is undone once", async () => {
    await pickTheIngredients();
    const cartNumber = await cartWith(true);
    const at = `${WEDNESDAY_BAKE}T15:00:00.000Z`;
    const readings = [{ step: "dough" as const, celsius: 23, at }];
    await api.recordReading({ ...night, cartNumber, step: "dough", celsius: 23 });
    await api.recordLeftCold({ ...night, cartNumber, hasLeft: true });
    expect((await api.getNightFloor()).carts).toEqual([{ cartNumber, readings, leftColdAt: at }]);
    const again = api.recordLeftCold({ ...night, cartNumber, hasLeft: true });
    await expect(again).rejects.toMatchObject({ code: "stale-values" });
    await api.recordLeftCold({ ...night, cartNumber, hasLeft: false });
    expect((await api.getNightFloor()).carts).toEqual([{ cartNumber, readings }]);
    const nothing = api.recordLeftCold({ ...night, cartNumber, hasLeft: false });
    await expect(nothing).rejects.toMatchObject({ code: "stale-values" });
  });

  it("holds the picking until it is undone, even on a rack without a temperature", async () => {
    await pickTheIngredients();
    const cartNumber = await cartWith(true);
    await api.recordLeftCold({ ...night, cartNumber, hasLeft: true });
    await expect(api.reopenLastStep(night)).rejects.toMatchObject({ code: "night-started" });
    await api.recordLeftCold({ ...night, cartNumber, hasLeft: false });
    await api.reopenLastStep(night);
    expect((await api.getProductionRun()).stage).toBe("open");
  });

  it("is refused before the picking, for bread that never rests in the cold and for an unknown rack", async () => {
    const leave = (cartNumber: number) => api.recordLeftCold({ ...night, cartNumber, hasLeft: true });
    await expect(leave(await cartWith(true))).rejects.toMatchObject({ code: "stage-out-of-order" });
    await pickTheIngredients();
    const straightToTheOven = await cartWith(false);
    expect(straightToTheOven).toBeGreaterThan(0);
    await expect(leave(straightToTheOven)).rejects.toMatchObject({ code: "unknown-item" });
    await expect(leave(999)).rejects.toMatchObject({ code: "unknown-item" });
    expect((await api.getNightFloor()).carts).toEqual([]);
  });
});

describe("the doughs", () => {
  const dough: DoughRecord = {
    productId: "french-roll",
    number: 1,
    celsius: 23.5,
    pieceGrams: 62,
    by: "Ana",
    at: `${WEDNESDAY_BAKE}T17:05:00.000Z`,
  };
  const save = (before: DoughRecord | null, after: DoughRecord | null) => api.saveDough({ ...night, before, after });
  const doughs = async () => (await api.getNightFloor()).doughs;

  it("are written, corrected and removed only over what the person saw", async () => {
    await expect(save(null, dough)).rejects.toMatchObject({ code: "stage-out-of-order" });
    await pickTheIngredients();
    await save(null, dough);
    await expect(save(null, { ...dough, by: "Caio" })).rejects.toMatchObject({ code: "stale-values" });
    const corrected = { ...dough, celsius: 24, pieceGrams: null };
    await save(dough, corrected);
    expect(await doughs()).toEqual([corrected]);
    await expect(save(dough, null)).rejects.toMatchObject({ code: "stale-values" });
    await save(corrected, null);
    expect(await doughs()).toEqual([]);
  });

  it("are as many as the mixer needs: 90 kg are 1,500 pieces of 60 g", async () => {
    const lastDough = Math.ceil(unitsOf((await api.getProductionRun()).orders, "french-roll") / 1_500);
    await pickTheIngredients();
    const last = { ...dough, number: lastDough };
    await save(null, last);
    await expect(save(null, { ...dough, number: lastDough + 1 })).rejects.toMatchObject({ code: "unknown-item" });
    expect(await doughs()).toEqual([last]);
  });

  it.each<[string, Partial<DoughRecord>, string]>([
    ["without a number", { number: 0 }, "unknown-item"],
    ["of a product that is not baked", { productId: "brigadeiro" }, "unknown-item"],
    ["without an hour", { at: "soon" }, "unknown-item"],
    ["with two decimal places", { celsius: 23.55 }, "invalid-number"],
    ["hotter than any thermometer", { celsius: 121 }, "invalid-number"],
    ["with part of a gram", { pieceGrams: 62.5 }, "invalid-number"],
    ["with a piece of more than 5 kg", { pieceGrams: 5_001 }, "invalid-number"],
    ["with a name that is too long", { by: "x".repeat(41) }, "name-too-long"],
  ])("are refused %s", async (_, change, code) => {
    await pickTheIngredients();
    await expect(save(null, { ...dough, ...change })).rejects.toMatchObject({ code });
    expect(await doughs()).toEqual([]);
  });

  it("do not become another dough in a correction", async () => {
    await pickTheIngredients();
    await save(null, dough);
    await expect(save(dough, { ...dough, number: 2 })).rejects.toMatchObject({ code: "unknown-item" });
    await expect(save(null, null)).rejects.toMatchObject({ code: "unknown-item" });
    expect(await doughs()).toEqual([dough]);
  });
});

describe("the stops of each place", () => {
  const stopOf = (change: Partial<NightStop>): NightStop => ({
    id: "stop-1",
    area: "oven",
    oven: null,
    cause: "equipment",
    startedAt: `${WEDNESDAY_BAKE}T15:00:00.000Z`,
    minutes: null,
    ...change,
  });
  const save = (before: NightStop | null, after: NightStop | null) => api.saveStop({ ...night, before, after });
  const stops = async () => (await api.getNightFloor()).stops;

  it.each<[NightStop["area"], NightStop["cause"], NightStop["cause"]]>([
    ["oven", "no-rack", "no-material"],
    ["dough", "no-ingredient", "no-rack"],
    ["packing", "no-bread", "no-dough"],
  ])("in the %s accept %s and refuse %s", async (area, own, ofAnotherPlace) => {
    await pickTheIngredients();
    const stop = stopOf({ area, cause: own });
    const wrong = stopOf({ id: "stop-2", area, cause: ofAnotherPlace, minutes: 5 });
    await save(null, stop);
    await expect(save(null, wrong)).rejects.toMatchObject({ code: "unknown-item" });
    expect(await stops()).toEqual([stop]);
  });

  it("can be open in each oven, in the dough and in the packing at the same time", async () => {
    await pickTheIngredients();
    const open = [
      stopOf({ id: "first", oven: 1 }),
      stopOf({ id: "second", oven: 2 }),
      stopOf({ id: "dough", area: "dough" }),
      stopOf({ id: "packing", area: "packing" }),
    ];
    for (const stop of open) await save(null, stop);
    expect(await stops()).toEqual(open);
  });

  it("are not open twice in the same oven, also when all the ovens stopped", async () => {
    await pickTheIngredients();
    const first = stopOf({ oven: 1 });
    const everyOven = stopOf({ id: "every" });
    await save(null, first);
    await expect(save(null, stopOf({ id: "again", oven: 1 }))).rejects.toMatchObject({ code: "stale-values" });
    await expect(save(null, everyOven)).rejects.toMatchObject({ code: "stale-values" });
    const closed = { ...first, minutes: 20 };
    await save(first, closed);
    await save(null, everyOven);
    await expect(save(null, stopOf({ id: "second", oven: 2 }))).rejects.toMatchObject({ code: "stale-values" });
    await expect(save(closed, first)).rejects.toMatchObject({ code: "stale-values" });
    expect(await stops()).toEqual([closed, everyOven]);
    await save(everyOven, null);
    expect(await stops()).toEqual([closed]);
  });

  it.each<[string, Partial<NightStop>, string]>([
    ["in an oven that the bakery does not have", { oven: 3 }, "unknown-item"],
    ["in the oven number 0", { oven: 0 }, "unknown-item"],
    ["in the dough with the number of an oven", { area: "dough", oven: 1 }, "unknown-item"],
    ["of more than 10 hours", { minutes: 601 }, "invalid-number"],
    ["with less than nothing", { minutes: -1 }, "invalid-number"],
  ])("are refused %s", async (_, change, code) => {
    await expect(save(null, stopOf({}))).rejects.toMatchObject({ code: "stage-out-of-order" });
    await pickTheIngredients();
    await expect(save(null, stopOf(change))).rejects.toMatchObject({ code });
    expect(await stops()).toEqual([]);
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
