import { beforeEach, describe, expect, it } from "vitest";
import type { ApiErrorCode } from "@/api/api-error";
import type { BakeryApi } from "@/api/bakery-api";
import { findById } from "@/domain/catalog";
import { rawMaterialMargin, recipeCost } from "@/domain/costing";
import { gramsOf, pickingList } from "@/domain/production-run";
import { openBakery } from "./test-bakery";
import { setValues } from "./test-changes";

const WEDNESDAY = "2026-08-12";
const YEAST = "fresh-yeast";
const YEAST_PRICE = { kind: "pack-prices", ingredientId: YEAST } as const;
const YEAST_COUNT = { kind: "stock", ingredientId: YEAST } as const;
const ORDERED_PACKS = 2;
const ORDERED_PRICE = 18_000;

const failure = (code: ApiErrorCode) => expect.objectContaining({ code });

describe("receiving a purchase", () => {
  let api: BakeryApi;
  let purchaseId: string;

  beforeEach(async () => {
    ({ api } = openBakery(WEDNESDAY));
    const { openPurchases } = await api.getStock();
    purchaseId = openPurchases[0]?.id ?? "";
    expect(openPurchases).toMatchObject([
      { items: [{ ingredientId: YEAST, packs: ORDERED_PACKS, packPriceCents: ORDERED_PRICE }] },
    ]);
  });

  const receive = (packs: number, packPriceCents: number) =>
    api.receivePurchase({ purchaseId, items: [{ ingredientId: YEAST, packs, packPriceCents }] });

  async function read() {
    const [{ ingredients }, { balances, openPurchases, movements }] = await Promise.all([
      api.getCatalog("en"),
      api.getStock(),
    ]);
    return { price: findById(ingredients, YEAST).packPriceCents, balances, openPurchases, movements };
  }

  async function pickIngredients() {
    const [catalog, { orders }] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
    await api.confirmPicking({ productionDate: WEDNESDAY, picked: pickingList(orders, catalog) });
  }

  it("waits for the days of the supplier, unless the purchase is already here", async () => {
    const items = [{ ingredientId: YEAST, packs: 1 }];
    const { supplierId } = findById((await api.getCatalog("en")).ingredients, YEAST);
    const expectedOn = async (id: string) =>
      (await api.getStock()).openPurchases.find((purchase) => purchase.id === id)?.expectedOn;
    expect(await expectedOn(await api.placePurchase({ supplierId, items, isHere: true }))).toBe(WEDNESDAY);
    expect(await expectedOn(await api.placePurchase({ supplierId, items }))).not.toBe(WEDNESDAY);
  });

  it("records what was paid and takes the new price to the recipes", async () => {
    const before = await read();
    await receive(2, 21_000);
    const { price, balances, openPurchases, movements } = await read();
    expect(price).toBe(21_000);
    expect(gramsOf(balances, YEAST)).toBe(gramsOf(before.balances, YEAST) + 20_000);
    expect(movements[0]).toMatchObject({ kind: "purchase", grams: 20_000, valueCents: 42_000 });
    expect(openPurchases).toEqual([]);
  });

  it("makes the coxinha cost more when the chicken arrives at a higher price", async () => {
    const coxinha = async () => {
      const { products, ingredients } = await api.getCatalog("en");
      const product = findById(products, "chicken-coxinha");
      const { unitCostCents } = recipeCost(product, ingredients);
      return [unitCostCents, 100 * rawMaterialMargin(product.salePriceCents, unitCostCents).marginRate].map(Math.round);
    };
    const chicken = { ingredientId: "chicken", packs: 1 };
    const boxId = await api.placePurchase({ supplierId: "butcher", items: [chicken] });
    expect(await coxinha()).toEqual([46, 58]);
    await api.receivePurchase({ purchaseId: boxId, items: [{ ...chicken, packPriceCents: 39_000 }] });
    expect(await coxinha()).toEqual([49, 55]);
  });

  it("keeps a price that changed after the order when the invoice has the ordered one", async () => {
    await setValues(api, [YEAST_PRICE, 20_000]);
    await receive(2, ORDERED_PRICE);
    const { price, movements } = await read();
    expect(price).toBe(20_000);
    expect(movements[0]).toMatchObject({ kind: "purchase", valueCents: 2 * ORDERED_PRICE });
  });

  it("undoes the rest of a delivery and then its first part", async () => {
    const start = await read();
    await receive(1, 21_000);
    const afterTheFirst = await read();
    expect(afterTheFirst.openPurchases).toMatchObject([
      { id: purchaseId, isRest: true, items: [{ ingredientId: YEAST, packs: 1, packPriceCents: 21_000 }] },
    ]);
    await receive(1, 22_000);
    expect(await read()).toMatchObject({ price: 22_000, openPurchases: [] });

    await api.undoReceipt(purchaseId);
    const { movements: withCorrection, ...afterTheFirstUndo } = await read();
    const { movements: withoutCorrection, ...expected } = afterTheFirst;
    expect(afterTheFirstUndo).toEqual(expected);
    expect(withCorrection.length).toBeGreaterThan(withoutCorrection.length);

    await api.undoReceipt(purchaseId);
    const { movements, ...end } = await read();
    const { movements: movementsBefore, ...beginning } = start;
    expect(end).toEqual(beginning);
    const added = movements.slice(0, movements.length - movementsBefore.length);
    expect(added.map(({ kind }) => kind)).toEqual(["correction", "correction", "purchase", "purchase"]);
    expect(added.reduce((total, { valueCents }) => total + valueCents, 0)).toBe(0);
  });

  it("undoes a receipt after a picking that was corrected", async () => {
    const start = await read();
    await receive(2, ORDERED_PRICE);
    await pickIngredients();
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    await api.undoReceipt(purchaseId);
    expect((await read()).balances).toEqual(start.balances);
  });

  it.each<[string, () => Promise<unknown>]>([
    ["the ingredients were picked", pickIngredients],
    ["the ingredient was counted", () => setValues(api, [YEAST_COUNT, 50_000])],
    ["the price changed again", () => setValues(api, [YEAST_PRICE, 19_000])],
    ["the rest was canceled", () => api.cancelPurchase(purchaseId)],
    ["it was already undone", () => api.undoReceipt(purchaseId)],
  ])("refuses to undo a receipt when %s", async (_, change) => {
    await receive(1, 21_000);
    await change();
    const before = await read();
    await expect(api.undoReceipt(purchaseId)).rejects.toEqual(failure("receipt-used"));
    expect(await read()).toEqual(before);
  });

  it.each([0, 1.5, Number.NaN, 10_000_000])("refuses %d as the price of a pack", async (price) => {
    const before = await read();
    await expect(receive(2, price)).rejects.toEqual(failure("invalid-number"));
    expect(await read()).toEqual(before);
  });
});

describe("writing down another purchase", () => {
  let api: BakeryApi;

  beforeEach(() => {
    ({ api } = openBakery(WEDNESDAY));
  });

  const saltIn = async () => findById((await api.getCatalog("en")).ingredients, "salt");
  const buySalt = (item: { packs: number; packPriceCents?: number }) =>
    api.placePurchase({ supplierId: "distributor", items: [{ ingredientId: "salt", ...item }] });

  it("only changes the price of the ingredient when it arrives", async () => {
    const before = await saltIn();
    const purchaseId = await buySalt({ packs: 2, packPriceCents: 4_500 });
    expect(await saltIn()).toEqual(before);
    await api.receivePurchase({ purchaseId, items: [{ ingredientId: "salt", packs: 2, packPriceCents: 4_500 }] });
    expect(await saltIn()).toEqual({ ...before, packPriceCents: 4_500, pricedOn: WEDNESDAY });
    const [latest] = (await api.getStock()).movements;
    expect(latest).toMatchObject({ kind: "purchase", supplierId: "distributor", grams: 50_000, valueCents: 9_000 });
    await api.undoReceipt(purchaseId);
    expect(await saltIn()).toEqual(before);
  });

  it("confirms the price when it arrives at the usual one", async () => {
    const { packPriceCents } = await saltIn();
    const purchaseId = await buySalt({ packs: 1 });
    await api.receivePurchase({ purchaseId, items: [{ ingredientId: "salt", packs: 1, packPriceCents }] });
    expect(await saltIn()).toMatchObject({ packPriceCents, pricedOn: WEDNESDAY });
  });

  it.each([0, 1.5, 10_000_000])("refuses %d as the price of a pack", async (packPriceCents) => {
    await expect(buySalt({ packs: 1, packPriceCents })).rejects.toEqual(failure("invalid-number"));
    expect((await api.getStock()).openPurchases).toHaveLength(1);
  });
});
