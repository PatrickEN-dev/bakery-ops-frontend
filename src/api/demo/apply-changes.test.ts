import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import { currentValue, undoOf, type CurrentData, type DataChange, type DataTarget } from "@/domain/data-change";
import { pickingList } from "@/domain/production-run";
import { createDemoApi } from "./demo-api";

const productionDate = "2026-08-12";
let api: BakeryApi;
let saved: string[];

beforeEach(() => {
  saved = [];
  api = createDemoApi({
    openStorage: () => ({ getItem: () => saved.at(-1) ?? null, setItem: (_, value) => void saved.push(value) }),
    now: () => new Date(`${productionDate}T12:00:00-03:00`),
  });
});

async function read(): Promise<CurrentData> {
  const [catalog, run, planAdjustments, { balances }] = await Promise.all([
    api.getCatalog("en"),
    api.getProductionRun(),
    api.getPlanAdjustments(),
    api.getStock(),
  ]);
  return { catalog, run, planAdjustments, balances };
}

const targets: [DataTarget, number][] = [
  [{ kind: "orders", customerId: "arco", productId: "french-roll" }, 1_234],
  [{ kind: "plan", deliveryDate: "2026-08-14", productId: "ciabatta" }, 0],
  [{ kind: "stock", ingredientId: "salt" }, 12_340],
  [{ kind: "pack-prices", ingredientId: "sugar" }, 9_990],
  [{ kind: "sale-prices", productId: "ciabatta" }, 101],
];

async function changes(): Promise<DataChange[]> {
  const data = await read();
  return targets.map(([target, to]) => ({ target, from: currentValue(data, target) ?? null, to }));
}

describe("applyChanges", () => {
  it("applies every kind with one save, and undo restores the data", async () => {
    const before = await read();
    const applied = await changes();
    await api.applyChanges({ productionDate, changes: applied });
    expect(saved).toHaveLength(1);
    const after = await read();
    expect(targets.map(([target]) => currentValue(after, target))).toEqual(targets.map(([, value]) => value));
    const { changes: back, keptCount } = undoOf(applied, after);
    expect(keptCount).toBe(0);
    await api.applyChanges({ productionDate, changes: back });
    expect(await read()).toEqual(before);
  });

  it.each<[string, (list: DataChange[]) => DataChange[], string]>([
    [
      "an old value",
      (list) => list.map((change, index) => (index === 4 ? { ...change, from: 1 } : change)),
      "stale-values",
    ],
    [
      "an unknown item",
      (list) => [...list, { target: { kind: "stock", ingredientId: "__proto__" }, from: 1, to: 2 }],
      "unknown-item",
    ],
    ["the same item twice", (list) => [...list, ...list.slice(0, 1)], "unknown-item"],
    [
      "a number above the limit",
      (list) => list.map((change, index) => (index === 4 ? { ...change, to: 1e9 } : change)),
      "invalid-number",
    ],
    [
      "a fraction",
      (list) => list.map((change, index) => (index === 2 ? { ...change, to: 1.5 } : change)),
      "invalid-number",
    ],
    [
      "an empty value",
      (list) => list.map((change, index) => (index === 0 ? { ...change, to: null } : change)),
      "invalid-number",
    ],
  ])("refuses everything with %s", async (_, spoil, code) => {
    const list = spoil(await changes());
    await expect(api.applyChanges({ productionDate, changes: list })).rejects.toMatchObject({ code });
    expect(saved).toEqual([]);
  });

  it("refuses the same command twice", async () => {
    const command = { productionDate, changes: await changes() };
    await api.applyChanges(command);
    await expect(api.applyChanges(command)).rejects.toMatchObject({ code: "stale-values" });
  });

  it("after picking, prices still change and orders are kept by undo", async () => {
    const applied = await changes();
    await api.applyChanges({ productionDate, changes: applied });
    const { run, catalog, balances } = await read();
    const needed = pickingList(run.orders, catalog);
    const enough = balances.map(({ ingredientId, grams }) => ({
      ingredientId,
      grams: Math.max(grams, needed.find((item) => item.ingredientId === ingredientId)?.grams ?? 0),
    }));
    await api.countStock({ counts: enough });
    await api.confirmPicking({ productionDate, picked: needed });
    const { changes: back, keptCount } = undoOf(applied, await read());
    expect(back.map(({ target }) => target.kind)).toEqual(["plan", "pack-prices", "sale-prices"]);
    expect(keptCount).toBe(2);
    await api.applyChanges({ productionDate, changes: back });
    await expect(api.applyChanges({ productionDate, changes: applied.slice(0, 1) })).rejects.toBeTruthy();
  });
});
