import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { BreadLoss } from "@/domain/night-floor";
import { unitsOf } from "@/domain/production-run";
import { openBakery, WEDNESDAY_BAKE } from "./test-bakery";
import { setValues } from "./test-changes";
import { countTheNight, dispatchTheNight, pickTheNight } from "./test-steps";

const night = { productionDate: WEDNESDAY_BAKE };
const crushed: BreadLoss = {
  id: "loss-1",
  productId: "white-loaf",
  units: 10,
  cause: "crushed",
  destination: "loose",
  cartNumber: null,
};
let api: BakeryApi;

beforeEach(() => {
  api = openBakery().api;
});

const save = (before: BreadLoss | null, after: BreadLoss | null) => api.saveBreadLoss({ ...night, before, after });

async function countedRun() {
  const run = await api.getProductionRun();
  if (run.stage !== "produced") throw new Error(run.stage);
  return run;
}

const producedOf = async (productId: string) => unitsOf((await countedRun()).produced, productId);

async function loavesMoved() {
  const { movements } = await api.getStock();
  return movements.flatMap((movement) =>
    "productId" in movement && movement.productId === "white-loaf" ? [movement] : [],
  );
}

async function loavesInTheStock() {
  return (await loavesMoved()).reduce((total, { units }) => total + units, 0);
}

describe("bread lost after the count", () => {
  beforeEach(async () => {
    await pickTheNight(api);
  });

  it("leaves what was produced, at the cost of the night and not at the price of today", async () => {
    await countTheNight(api, { "white-loaf": 500 });
    const unitCostCents = (await countedRun()).produced.find(
      ({ productId }) => productId === "white-loaf",
    )?.unitCostCents;
    await setValues(api, [{ kind: "pack-prices", ingredientId: "wheat-flour" }, 99_999]);
    await save(null, crushed);
    const { id, cartNumber, ...lost } = crushed;
    expect(await producedOf("white-loaf")).toBe(490);
    expect((await countedRun()).losses).toEqual([{ ...lost, unitCostCents }]);
    expect((await loavesMoved())[0]).toMatchObject({
      kind: "loss",
      units: -10,
      valueCents: -Math.round(10 * (unitCostCents ?? 0)),
    });
    expect((await api.getNightFloor()).losses).toEqual([{ ...lost, id, cartNumber }]);
  });

  it("moves only the difference when it is corrected, and gives everything back when it is undone", async () => {
    await countTheNight(api, { "white-loaf": 500 });
    const counted = await loavesInTheStock();
    const fewer = { ...crushed, units: 4 };
    await save(null, crushed);
    await save(crushed, fewer);
    expect(await producedOf("white-loaf")).toBe(496);
    expect((await loavesMoved())[0]).toMatchObject({ units: 6 });
    await expect(save(crushed, null)).rejects.toMatchObject({ code: "stale-values" });
    await save(fewer, null);
    expect(await producedOf("white-loaf")).toBe(500);
    expect((await countedRun()).losses).toEqual([]);
    expect(await loavesInTheStock()).toBe(counted);
  });

  it("gives the units back to the first bread when it was written for the wrong one", async () => {
    await countTheNight(api, { "white-loaf": 500, "french-roll": 3_000 });
    await save(null, crushed);
    await save(crushed, { ...crushed, productId: "french-roll" });
    expect(await producedOf("white-loaf")).toBe(500);
    expect(await producedOf("french-roll")).toBe(2_990);
  });

  it("never takes more than was counted, next to what was already lost", async () => {
    await save(null, { ...crushed, units: 20 });
    await countTheNight(api, { "white-loaf": 50 });
    const another = { ...crushed, id: "loss-2" };
    await expect(save(null, { ...another, units: 51 })).rejects.toMatchObject({ code: "invalid-number" });
    expect(await producedOf("white-loaf")).toBe(50);
    await save(null, { ...another, units: 50 });
    expect(await producedOf("white-loaf")).toBe(0);
  });

  it("gives back every number when the count is reopened, and stays written for the next count", async () => {
    const beforeTheCount = await loavesInTheStock();
    await countTheNight(api, { "white-loaf": 500 });
    await save(null, crushed);
    await api.reopenLastStep(night);
    expect((await api.getProductionRun()).stage).toBe("picked");
    expect(await loavesInTheStock()).toBe(beforeTheCount);
    expect((await api.getNightFloor()).losses).toEqual([crushed]);
    await countTheNight(api, { "white-loaf": 490 });
    const [lost, baked] = await loavesMoved();
    expect([baked, lost]).toMatchObject([
      { kind: "production", units: 500 },
      { kind: "loss", units: -10 },
    ]);
    expect(await loavesInTheStock()).toBe(beforeTheCount + 490);
  });
});

describe("bread lost before the count", () => {
  it("cannot be more than what was ordered, with all its losses together", async () => {
    await setValues(api, [{ kind: "orders", customerId: "arco", productId: "white-loaf" }, 100]);
    const ordered = unitsOf((await api.getProductionRun()).orders, "white-loaf");
    await pickTheNight(api);
    const moved = await loavesMoved();
    await save(null, { ...crushed, units: ordered - 5 });
    const another = { ...crushed, id: "loss-2" };
    await expect(save(null, { ...another, units: 6 })).rejects.toMatchObject({ code: "invalid-number" });
    await save(null, { ...another, units: 5 });
    expect((await api.getNightFloor()).losses).toHaveLength(2);
    expect(await loavesMoved()).toEqual(moved);
  });

  it.each([
    [0, "incomplete-item"],
    [-1, "invalid-number"],
    [1.5, "invalid-number"],
  ])("is refused with %d units", async (units, code) => {
    await pickTheNight(api);
    await expect(save(null, { ...crushed, units })).rejects.toMatchObject({ code });
    expect((await api.getNightFloor()).losses).toEqual([]);
  });

  it("is refused before the picking and after the dispatch", async () => {
    await expect(save(null, crushed)).rejects.toMatchObject({ code: "stage-out-of-order" });
    await pickTheNight(api);
    await countTheNight(api);
    await dispatchTheNight(api);
    await expect(save(null, crushed)).rejects.toMatchObject({ code: "run-locked" });
  });
});
