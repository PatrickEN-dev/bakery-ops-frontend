import { describe, expect, it } from "vitest";
import { currentValue, undoOf, type DataTarget } from "@/domain/data-change";
import { openBakery, WEDNESDAY_BAKE } from "./test-bakery";
import { setValues } from "./test-changes";

const productionDate = WEDNESDAY_BAKE;
const deliveryDate = "2027-03-12";

const orderTarget: DataTarget = { kind: "orders", customerId: "arco", productId: "french-roll" };
const planTarget: DataTarget = { kind: "plan", deliveryDate, productId: "ciabatta" };
const packPriceTarget: DataTarget = { kind: "pack-prices", ingredientId: "sugar" };
const salePriceTarget: DataTarget = { kind: "sale-prices", productId: "ciabatta" };
const stockTarget: DataTarget = { kind: "stock", ingredientId: "sugar" };

async function bakeryWithTypedValues() {
  const { api, saved, read } = openBakery();
  await setValues(api, [orderTarget, 1_700], [planTarget, 500], [packPriceTarget, 8_100], [salePriceTarget, 99]);
  const current = async () => (await read()).source.current;
  return { api, saved, current };
}

describe("undoing an import", () => {
  it.each<[string, DataTarget, number]>([
    ["an order", orderTarget, 1_850],
    ["a typed plan", planTarget, 480],
    ["the price of a pack", packPriceTarget, 8_200],
    ["a sale price", salePriceTarget, 101],
  ])("leaves the stored text of %s exactly as it was", async (_, target, value) => {
    const { api, saved, current } = await bakeryWithTypedValues();
    const before = saved.at(-1);
    const applied = await setValues(api, [target, value]);
    expect(currentValue(await current(), target)).toBe(value);
    expect(saved.at(-1)).not.toBe(before);
    await api.applyChanges({ productionDate, changes: undoOf(applied, await current()).changes });
    expect(saved.at(-1)).toBe(before);
  });

  it("keeps and counts a value that somebody changed after the import", async () => {
    const { api, current } = await bakeryWithTypedValues();
    const applied = await setValues(api, [orderTarget, 1_850], [salePriceTarget, 101]);
    await setValues(api, [salePriceTarget, 120]);
    const { changes, keptCount } = undoOf(applied, await current());
    expect(keptCount).toBe(1);
    await api.applyChanges({ productionDate, changes });
    const after = await current();
    expect(currentValue(after, orderTarget)).toBe(1_700);
    expect(currentValue(after, salePriceTarget)).toBe(120);
  });

  it("is refused as a whole when it was prepared before the last change", async () => {
    const { api, saved, current } = await bakeryWithTypedValues();
    const applied = await setValues(api, [orderTarget, 1_850], [salePriceTarget, 101]);
    const { changes } = undoOf(applied, await current());
    await setValues(api, [salePriceTarget, 120]);
    const before = saved.at(-1);
    await expect(api.applyChanges({ productionDate, changes })).rejects.toMatchObject({ code: "stale-values" });
    expect(saved.at(-1)).toBe(before);
  });

  it("records a stock count and its undo as two movements, valued with the imported price", async () => {
    const { api, current } = await bakeryWithTypedValues();
    const { movements: earlier } = await api.getStock();
    const grams = currentValue(await current(), stockTarget) ?? 0;
    const applied = await setValues(api, [stockTarget, grams + 25_000], [packPriceTarget, 8_200]);
    await api.applyChanges({ productionDate, changes: undoOf(applied, await current()).changes });
    const { movements } = await api.getStock();
    expect(currentValue(await current(), stockTarget)).toBe(grams);
    expect(movements.slice(0, movements.length - earlier.length)).toMatchObject([
      { kind: "count", ingredientId: "sugar", grams: -25_000, valueCents: -8_100 },
      { kind: "count", ingredientId: "sugar", grams: 25_000, valueCents: 8_200 },
    ]);
  });
});
