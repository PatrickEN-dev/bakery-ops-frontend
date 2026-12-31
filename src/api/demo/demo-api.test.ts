import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { ApiErrorCode } from "@/api/api-error";
import { addDays, coveredDeliveries, firstProductionDateFrom, USUAL_WORK_DAYS, type IsoDate } from "@/domain/calendar";
import { findById, isBread } from "@/domain/catalog";
import { doughGramsPerUnit, recipeCost } from "@/domain/costing";
import type { DataTarget } from "@/domain/data-change";
import { dispatchedUnits } from "@/domain/history";
import { lastSalesOnSameWeekday, planDeliveriesAfterRun } from "@/domain/planning";
import { gramsOf, pickingList, recipeConsumption, unitsOf } from "@/domain/production-run";
import { ingredientNeeds } from "@/domain/purchasing";
import type { SpecialOrder } from "@/domain/special-order";
import type { StockMovement } from "@/domain/stock";
import { supplyOf } from "@/domain/supply";
import { createDemoApi } from "./demo-api";
import { setValues, type WantedValue } from "./test-changes";

const WEDNESDAY = "2026-08-12";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    corrupt: (value: string) => entries.forEach((_, key) => entries.set(key, value)),
    contents: () => [...entries.values()],
  };
}

const atNoon = (date: IsoDate) => () => new Date(`${date}T12:00:00-03:00`);

async function readNeeds(api: BakeryApi) {
  const [catalog, run, adjustments, specialOrders, stock, history, workDays] = await Promise.all([
    api.getCatalog("en"),
    api.getProductionRun(),
    api.getPlanAdjustments(),
    api.getSpecialOrders(),
    api.getStock(),
    api.getHistory(),
    api.getWorkDays(),
  ]);
  const plannedDeliveries = planDeliveriesAfterRun({
    run,
    workDays,
    products: catalog.products,
    history,
    adjustments,
    specialOrders,
  });
  const forecast = { catalog, run, workDays, plannedDeliveries, specialOrders, stock };
  return { ...forecast, history, needs: ingredientNeeds(forecast) };
}

const FRENCH_ROLLS = { kind: "orders", customerId: "arco", productId: "french-roll" } as const;
const FLOUR_PRICE = { kind: "pack-prices", ingredientId: "wheat-flour" } as const;
const SALT = { kind: "stock", ingredientId: "salt" } as const;

async function orderMoreFrenchRolls(api: BakeryApi, extraUnits: number) {
  const { orders } = await api.getProductionRun();
  const { customerId, productId } = FRENCH_ROLLS;
  const current = orders.find((order) => order.customerId === customerId && order.productId === productId);
  await setValues(api, [FRENCH_ROLLS, (current?.units ?? 0) + extraUnits]);
}

const failure = (code: ApiErrorCode) => expect.objectContaining({ code });

describe("demo data", () => {
  it("gives every dough exactly the weight its yield needs", async () => {
    const doughGramsByProduct: Record<string, number> = {
      "french-roll": 60,
      "mini-french-roll": 30,
      "hot-dog-bun": 56,
      "brioche-bun": 80,
      "white-loaf": 560,
      ciabatta: 100,
      "sweet-bun": 56,
      "cheese-bread": 35,
      "mozzarella-pizza": 614,
      "chicken-coxinha": 60,
      brigadeiro: 23,
    };
    const api = createDemoApi({ openStorage: memoryStorage, now: atNoon(WEDNESDAY) });
    const { products, ingredients } = await api.getCatalog("en");
    for (const product of products) {
      expect(doughGramsPerUnit(product.recipe), product.id).toBe(doughGramsByProduct[product.id]);
      expect(product.salePriceCents).toBeGreaterThan(recipeCost(product, ingredients).unitCostCents);
    }
  });

  const firstDaysOfMonths = Array.from({ length: 12 }, (_, month) =>
    new Date(Date.UTC(2026, month, 1)).toISOString().slice(0, 10),
  );

  it.each(firstDaysOfMonths)("tells a consistent story on every day of the month of %s", async (firstDay) => {
    for (let date = firstDay; date.slice(0, 7) === firstDay.slice(0, 7); date = addDays(date, 1)) {
      const storage = memoryStorage();
      const api = createDemoApi({ openStorage: () => storage, now: atNoon(date) });
      const { catalog, run, stock, history, plannedDeliveries, needs } = await readNeeds(api);

      expect(run.productionDate, date).toBe(firstProductionDateFrom(date));
      for (const { deliveryDate, quantities } of plannedDeliveries) {
        for (const { productId } of quantities) {
          expect(lastSalesOnSameWeekday(history, productId, deliveryDate, USUAL_WORK_DAYS), date).toHaveLength(4);
        }
      }
      expect(
        needs.filter(({ packsToBuy }) => packsToBuy > 0),
        date,
      ).toMatchObject([{ ingredient: { id: "chicken" }, packsToBuy: 1 }]);
      for (const { ingredientId, grams } of recipeConsumption(run.orders, catalog)) {
        expect(gramsOf(stock.balances, ingredientId), `${date} ${ingredientId}`).toBeGreaterThanOrEqual(grams);
      }

      await setValues(api, [FRENCH_ROLLS, 9_000]);
      const { needs: needsAfterOrder } = await readNeeds(api);
      const toBuy = needsAfterOrder.filter(({ packsToBuy }) => packsToBuy > 0);
      expect(
        toBuy.map(({ ingredient }) => ingredient.id),
        date,
      ).toEqual(["wheat-flour", "chicken"]);
    }
  });

  it.each([
    ["an ordinary Wednesday", "2026-08-12"],
    ["a Saturday, whose bake has two deliveries", "2026-08-15"],
    ["the day before a holiday", "2026-09-04"],
    ["Christmas eve", "2026-12-24"],
    ["the last bake of a year", "2026-12-31"],
    ["the Saturday of a carnival", "2027-02-06"],
    ["the day before Good Friday", "2027-03-25"],
    ["a Christmas eve before a Saturday", "2027-12-24"],
  ])("opens on %s with a special order that waits for chicken, and it can still arrive", async (_, date) => {
    const api = createDemoApi({ openStorage: memoryStorage, now: atNoon(date) });
    const { specialOrders, ...forecast } = await readNeeds(api);
    expect(specialOrders.map((order) => supplyOf(order, { ...forecast, specialOrders }))).toMatchObject([
      { kind: "in-stock" },
      { kind: "to-buy", purchases: [{ supplier: { id: "butcher" }, isDueToday: false, isLate: false }] },
      { kind: "later" },
    ]);
  });

  it.each([
    ["a Wednesday", "2026-08-12", "2026-08-11"],
    ["a Sunday, when the day is not over", "2026-08-16", "2026-08-15"],
    ["a Christmas Saturday", "2027-12-25", "2027-12-24"],
  ])("reports only finished deliveries on %s", async (_, today, lastDelivery) => {
    const history = await createDemoApi({ openStorage: memoryStorage, now: atNoon(today) }).getHistory();
    expect(history.at(-1)?.deliveryDate).toBe(lastDelivery);
  });

  it("ships the special orders of the night before, so they do not become a loss", async () => {
    const { movements } = await createDemoApi({ openStorage: memoryStorage, now: atNoon(WEDNESDAY) }).getStock();
    const unitsMoved = (kind: StockMovement["kind"]) =>
      movements.flatMap((movement) =>
        movement.kind === kind && "productId" in movement && movement.productId === "mozzarella-pizza"
          ? [movement.units]
          : [],
      );
    expect(unitsMoved("dispatch")).toEqual([-50]);
    expect(unitsMoved("loss")).toEqual([-1]);
  });

  it("adds up the orders of bread of every delivery a run covers", async () => {
    const saturday = "2026-08-15";
    const deliveryDates = coveredDeliveries(saturday);
    expect(deliveryDates).toEqual(["2026-08-16", "2026-08-17"]);
    const run = await createDemoApi({ openStorage: memoryStorage, now: atNoon(saturday) }).getProductionRun();
    const later = createDemoApi({ openStorage: memoryStorage, now: atNoon("2026-08-20") });
    const deliveries = (await later.getHistory()).filter(({ deliveryDate }) => deliveryDates.includes(deliveryDate));
    for (const { id: productId } of (await later.getCatalog("en")).products.filter(isBread)) {
      const dispatched = deliveries
        .filter((record) => record.productId === productId)
        .reduce((total, record) => total + dispatchedUnits(record), 0);
      expect(unitsOf(run.orders, productId), productId).toBe(dispatched);
    }
  });
});

describe("demo commands", () => {
  let storage: ReturnType<typeof memoryStorage>;
  let api: BakeryApi;

  beforeEach(() => {
    storage = memoryStorage();
    api = createDemoApi({ openStorage: () => storage, now: atNoon(WEDNESDAY) });
  });

  async function pickTheoreticalQuantities() {
    const { catalog, run } = await readNeeds(api);
    const picked = pickingList(run.orders, catalog);
    await api.confirmPicking({ productionDate: WEDNESDAY, picked });
    return picked;
  }

  async function produceOrdersPlus(extraUnits: number) {
    const [{ products }, { orders }] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
    const produced = products.map(({ id: productId }) => ({
      productId,
      units: unitsOf(orders, productId) + extraUnits,
    }));
    await api.confirmProduction({ productionDate: WEDNESDAY, produced });
  }

  it("takes the picked ingredients out of stock and locks the orders", async () => {
    const before = await api.getStock();
    const picked = await pickTheoreticalQuantities();
    const after = await api.getStock();
    expect(gramsOf(after.balances, "wheat-flour")).toBe(
      gramsOf(before.balances, "wheat-flour") - gramsOf(picked, "wheat-flour"),
    );
    await expect(orderMoreFrenchRolls(api, 1)).rejects.toEqual(failure("run-locked"));
  });

  it("closes a day in which one customer orders the largest quantity a field accepts", async () => {
    const { productionDate } = await api.getProductionRun();
    await setValues(api, [FRENCH_ROLLS, 99_999]);
    const { needs } = await readNeeds(api);
    const items = needs
      .filter(({ packsToBuy }) => packsToBuy > 0)
      .map(({ ingredient, packsToBuy }) => ({
        ingredientId: ingredient.id,
        supplierId: ingredient.supplierId,
        packs: packsToBuy,
      }));
    for (const { id: supplierId } of (await api.getCatalog("en")).suppliers) {
      const supplierItems = items.filter((item) => item.supplierId === supplierId);
      if (supplierItems.length > 0) await api.placePurchase({ supplierId, items: supplierItems });
    }
    for (const { id, items: ordered } of (await api.getStock()).openPurchases) {
      await api.receivePurchase({ purchaseId: id, items: ordered });
    }
    await pickTheoreticalQuantities();
    await produceOrdersPlus(0);
    await api.confirmDispatch({ productionDate, dispatched: (await api.getProductionRun()).orders });
    expect((await api.getProductionRun()).stage).toBe("dispatched");
  });

  it("keeps every balance and every value in whole grams and cents", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(7);
    const { balances, movements } = await api.getStock();
    expect(balances.filter(({ grams }) => !Number.isInteger(grams))).toEqual([]);
    expect(movements.filter(({ valueCents }) => !Number.isInteger(valueCents))).toEqual([]);
  });

  it("goes back to the suggestion when a planned quantity is cleared", async () => {
    const rolls = { kind: "plan", deliveryDate: "2026-08-14", productId: "french-roll" } as const;
    const loaves = { ...rolls, productId: "white-loaf" };
    await setValues(api, [rolls, 10], [loaves, 4]);
    await setValues(api, [rolls, null], [loaves, 6]);
    expect(await api.getPlanAdjustments()).toEqual([{ deliveryDate: "2026-08-14", productId: "white-loaf", units: 6 }]);
    const command = { productionDate: "2026-08-11", changes: [{ target: rolls, from: null, to: 10 }] };
    await expect(api.applyChanges(command)).rejects.toEqual(failure("stale-run"));
  });

  it("refuses to pick more than the balance", async () => {
    const { balances } = await api.getStock();
    const picked = balances.map(({ ingredientId, grams }) => ({ ingredientId, grams: grams + 1 }));
    await expect(api.confirmPicking({ productionDate: WEDNESDAY, picked })).rejects.toEqual(
      failure("insufficient-stock"),
    );
  });

  it("refuses to confirm the same stage twice or out of order", async () => {
    await expect(produceOrdersPlus(0)).rejects.toEqual(failure("stage-out-of-order"));
    await pickTheoreticalQuantities();
    const { balances } = await api.getStock();
    await expect(pickTheoreticalQuantities()).rejects.toEqual(failure("stage-out-of-order"));
    expect((await api.getStock()).balances).toEqual(balances);
  });

  it("records the loss at the cost of production even if a price changes later", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(10);
    const { products, ingredients } = await api.getCatalog("en");
    const costBefore = products.map((product) => recipeCost(product, ingredients).unitCostCents);
    await setValues(api, [FLOUR_PRICE, 99_999]);

    const { orders } = await api.getProductionRun();
    const earlierIds = (await api.getStock()).movements.map(({ id }) => id);
    await api.confirmDispatch({ productionDate: WEDNESDAY, dispatched: orders });

    const { movements } = await api.getStock();
    const losses = movements.filter(({ id, kind }) => kind === "loss" && !earlierIds.includes(id));
    expect(losses.map(({ valueCents }) => valueCents).toReversed()).toEqual(
      costBefore.map((cost) => Math.round(-10 * cost)),
    );
  });

  it("keeps the extra ingredients of a night at the cost of that night, until its production is corrected", async () => {
    const extraFlour = { ingredientId: "wheat-flour", grams: 10_000, costCents: 3_500 };
    const { catalog, run } = await readNeeds(api);
    const picked = pickingList(run.orders, catalog).map((item) =>
      item.ingredientId === extraFlour.ingredientId ? { ...item, grams: item.grams + extraFlour.grams } : item,
    );
    await api.confirmPicking({ productionDate: WEDNESDAY, picked });
    await produceOrdersPlus(0);
    await setValues(api, [FLOUR_PRICE, 99_999]);
    expect(await api.getProductionRun()).toMatchObject({ stage: "produced", extraUse: [extraFlour] });

    await api.confirmDispatch({ productionDate: WEDNESDAY, dispatched: run.orders });
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    expect(await api.getProductionRun()).toMatchObject({ stage: "produced", extraUse: [extraFlour] });
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    const recipes = catalog.products.map(({ id: productId, recipe }) => ({ productId, recipe }));
    const pickedAtThePrice = picked.map((item) => {
      const { packGrams, packPriceCents } = findById(catalog.ingredients, item.ingredientId);
      return { ...item, packGrams, packPriceCents };
    });
    expect(await api.getProductionRun()).toEqual({ ...run, stage: "picked", picked: pickedAtThePrice, recipes });
  });

  it("costs the same when a price changes between the picking and the count", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(5);
    const night = await api.getProductionRun();
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    await setValues(api, [FLOUR_PRICE, 2 * 8_750]);
    await produceOrdersPlus(5);
    expect(await api.getProductionRun()).toEqual(night);
  });

  it("uses exactly what the recipes ask for on a right night", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(0);
    expect(await api.getProductionRun()).toMatchObject({ extraUse: [] });
  });

  it("takes out of stock exactly the value that the production put in", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(10);
    const { orders } = await api.getProductionRun();
    await api.confirmDispatch({ productionDate: WEDNESDAY, dispatched: orders });
    const { products, ingredients } = await api.getCatalog("en");
    const cost = recipeCost(findById(products, "french-roll"), ingredients).unitCostCents;
    const { movements } = await api.getStock();
    const ofTheRolls = movements.filter((one) => "productId" in one && one.productId === "french-roll").slice(0, 3);
    const units = unitsOf(orders, "french-roll");
    expect(Object.fromEntries(ofTheRolls.map(({ kind, valueCents }) => [kind, valueCents]))).toEqual({
      production: Math.round((units + 10) * cost),
      dispatch: Math.round(-units * cost),
      loss: Math.round(-10 * cost),
    });
  });

  it("refuses to dispatch more than was produced", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(0);
    const { orders } = await api.getProductionRun();
    const dispatched = orders.map((order) => ({ ...order, units: order.units + 1 }));
    await expect(api.confirmDispatch({ productionDate: WEDNESDAY, dispatched })).rejects.toEqual(
      failure("dispatch-exceeds-production"),
    );
  });

  it("turns a purchase into stock once, when it arrives", async () => {
    const before = gramsOf((await api.getStock()).balances, "wheat-flour");
    await api.placePurchase({ supplierId: "mill", items: [{ ingredientId: "wheat-flour", packs: 3 }] });
    await setValues(api, [FLOUR_PRICE, 99_999]);
    const { balances, openPurchases } = await api.getStock();
    expect(gramsOf(balances, "wheat-flour")).toBe(before);

    const purchaseId = openPurchases.at(-1)?.id ?? "";
    const arrived = { purchaseId, items: [{ ingredientId: "wheat-flour", packs: 3, packPriceCents: 8_750 }] };
    await api.receivePurchase(arrived);
    const { balances: balancesAfter, movements } = await api.getStock();
    expect(gramsOf(balancesAfter, "wheat-flour")).toBe(before + 75_000);
    expect(movements[0]).toMatchObject({ kind: "purchase", grams: 75_000, valueCents: 3 * 8_750 });
    await expect(api.receivePurchase(arrived)).rejects.toEqual(failure("purchase-not-found"));
  });

  it("puts in stock only the packs that arrived", async () => {
    const { balances, openPurchases } = await api.getStock();
    const purchaseId = openPurchases[0]?.id ?? "";
    const receive = (packs: number) =>
      api.receivePurchase({ purchaseId, items: [{ ingredientId: "fresh-yeast", packs, packPriceCents: 18_000 }] });
    await expect(receive(0)).rejects.toEqual(failure("nothing-arrived"));
    await receive(1);
    const after = await api.getStock();
    expect(gramsOf(after.balances, "fresh-yeast")).toBe(gramsOf(balances, "fresh-yeast") + 10_000);
    expect(after.openPurchases.flatMap(({ items }) => items)).toMatchObject([
      { ingredientId: "fresh-yeast", packs: 1 },
    ]);
  });

  it("tells which purchase was placed, so exactly that one can be canceled", async () => {
    const { openPurchases } = await api.getStock();
    const place = () => api.placePurchase({ supplierId: "mill", items: [{ ingredientId: "wheat-flour", packs: 3 }] });
    const purchaseId = await place();
    await place();
    await api.cancelPurchase(purchaseId);
    const ids = (await api.getStock()).openPurchases.map(({ id }) => id);
    expect(ids).toHaveLength(openPurchases.length + 1);
    expect(ids).not.toContain(purchaseId);
  });

  it("opens with a purchase that arrives on the day of the visit", async () => {
    const { openPurchases } = await api.getStock();
    expect(openPurchases).toMatchObject([{ supplierId: "yeast-maker", expectedOn: WEDNESDAY }]);
  });

  it("writes down when a purchase arrives, by the days that the supplier takes", async () => {
    await api.placePurchase({ supplierId: "mill", items: [{ ingredientId: "wheat-flour", packs: 1 }] });
    await api.placePurchase({ supplierId: "yeast-maker", items: [{ ingredientId: "fresh-yeast", packs: 1 }] });
    const placed = (await api.getStock()).openPurchases.slice(-2);
    expect(placed.map(({ expectedOn }) => expectedOn)).toEqual(["2026-08-14", "2026-08-13"]);
  });

  it("cancels a purchase and brings it back", async () => {
    const { openPurchases } = await api.getStock();
    const purchaseId = openPurchases[0]?.id ?? "";
    await api.cancelPurchase(purchaseId);
    expect((await api.getStock()).openPurchases).toEqual([]);
    await expect(api.cancelPurchase(purchaseId)).rejects.toEqual(failure("purchase-not-found"));
    await api.restorePurchase(purchaseId);
    expect((await api.getStock()).openPurchases).toEqual(openPurchases);
    await expect(api.restorePurchase(purchaseId)).rejects.toEqual(failure("purchase-not-found"));
  });

  it("records a stock count as the difference from the balance", async () => {
    const before = gramsOf((await api.getStock()).balances, "salt");
    await setValues(api, [SALT, before - 1_250]);
    const { balances, movements } = await api.getStock();
    expect(gramsOf(balances, "salt")).toBe(before - 1_250);
    expect(movements[0]).toMatchObject({ kind: "count", ingredientId: "salt", grams: -1_250, valueCents: -200 });
    await setValues(api, [SALT, before - 1_250]);
    expect((await api.getStock()).movements).toHaveLength(movements.length);
  });

  it("reopens the steps of the day one by one and puts everything back", async () => {
    const start = await api.getStock();
    await pickTheoreticalQuantities();
    await produceOrdersPlus(10);
    await api.confirmDispatch({
      productionDate: WEDNESDAY,
      dispatched: (await api.getProductionRun()).orders,
    });
    for (const stage of ["produced", "picked", "open"]) {
      await api.reopenLastStep({ productionDate: WEDNESDAY });
      expect((await api.getProductionRun()).stage).toBe(stage);
    }
    await expect(api.reopenLastStep({ productionDate: WEDNESDAY })).rejects.toEqual(failure("stage-out-of-order"));
    const { balances, movements } = await api.getStock();
    expect(balances).toEqual(start.balances);
    const newMovements = movements.slice(0, movements.length - start.movements.length);
    expect(newMovements.reduce((total, { valueCents }) => total + valueCents, 0)).toBe(0);
    await orderMoreFrenchRolls(api, 50);
  });

  it("reopens only the last confirmation of a step that was confirmed twice", async () => {
    const start = (await api.getStock()).balances;
    await pickTheoreticalQuantities();
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    await pickTheoreticalQuantities();
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    expect((await api.getStock()).balances).toEqual(start);
  });

  it("refuses to produce more than the orders of a run can reach", async () => {
    await pickTheoreticalQuantities();
    const { products } = await api.getCatalog("en");
    const produced = products.map(({ id: productId }) => ({ productId, units: 1_000_000 }));
    await expect(api.confirmProduction({ productionDate: WEDNESDAY, produced })).rejects.toEqual(
      failure("invalid-number"),
    );
  });

  it("offers every balance as an amount the scale can weigh", async () => {
    const { balances } = await api.getStock();
    expect(balances.filter(({ grams }) => grams % 10 !== 0)).toEqual([]);
  });

  it("refuses a bread or a pack that costs nothing", async () => {
    await expect(setValues(api, [FLOUR_PRICE, 0])).rejects.toEqual(failure("invalid-number"));
  });

  it.each([-1, 1.5, Number.NaN, 100_000])("refuses %d as an order quantity", async (units) => {
    await expect(setValues(api, [FRENCH_ROLLS, units])).rejects.toEqual(failure("invalid-number"));
  });

  async function expectRefusal(command: () => Promise<unknown>, code: ApiErrorCode = "unknown-item") {
    const contents = storage.contents();
    expect(contents).toHaveLength(1);
    await expect(command()).rejects.toEqual(failure(code));
    expect(storage.contents()).toEqual(contents);
  }

  const plan = { kind: "plan", deliveryDate: "2026-08-14", productId: "french-roll" } as const;
  const flour = { ingredientId: "wheat-flour", packs: 1 };
  const set = (...targets: DataTarget[]) => setValues(api, ...targets.map((target): WantedValue => [target, 1]));
  const receiveYeast = (...ingredientIds: string[]) =>
    api.receivePurchase({
      purchaseId: "purchase-1042",
      items: ingredientIds.map((ingredientId) => ({ ingredientId, packs: 1, packPriceCents: 18_000 })),
    });

  it.each<[string, () => Promise<unknown>]>([
    ["an order from an unknown customer", () => set({ ...FRENCH_ROLLS, customerId: "nobody" })],
    [
      "an order of an unknown product after a good one",
      () => set(FRENCH_ROLLS, { ...FRENCH_ROLLS, productId: "cake" }),
    ],
    ["the same order twice", () => set(FRENCH_ROLLS, FRENCH_ROLLS)],
    ["a plan for an unknown product", () => set({ ...plan, productId: "cake" })],
    ["a plan for something that is not bread", () => set({ ...plan, productId: "mozzarella-pizza" })],
    ["a plan for a day of the next bake", () => set({ ...plan, deliveryDate: "2026-08-13" })],
    ["a plan after the last planned day", () => set({ ...plan, deliveryDate: "2026-08-20" })],
    ["a plan for a text that is not a date", () => set({ ...plan, deliveryDate: "tomorrow" })],
    ["the same plan twice", () => setValues(api, [plan, 1], [plan, null])],
    ["a price for an unknown ingredient", () => set({ kind: "pack-prices", ingredientId: "gold" })],
    ["a price for __proto__", () => set({ kind: "pack-prices", ingredientId: "__proto__" })],
    ["a price for constructor", () => set({ kind: "sale-prices", productId: "constructor" })],
    ["a purchase from an unknown supplier", () => api.placePurchase({ supplierId: "nobody", items: [flour] })],
    ["a purchase the supplier does not sell", () => api.placePurchase({ supplierId: "dairy", items: [flour] })],
    ["a purchase of the same item twice", () => api.placePurchase({ supplierId: "mill", items: [flour, flour] })],
    ["an arrival with another item", () => receiveYeast("salt")],
    ["an arrival without an item", () => receiveYeast()],
    ["a count of an unknown ingredient", () => set({ kind: "stock", ingredientId: "gold" })],
  ])("refuses %s and changes nothing", async (_, command) => {
    await orderMoreFrenchRolls(api, 1);
    await expectRefusal(command);
  });

  describe.each<[string, <Row>(rows: Row[], unknownRow: Row) => Row[]]>([
    ["a missing row", (rows) => rows.slice(1)],
    ["a repeated row", (rows) => [...rows, ...rows.slice(0, 1)]],
    ["an unknown row", (rows, unknownRow) => [...rows.slice(1), unknownRow]],
  ])("with %s", (_, spoil) => {
    beforeEach(() => orderMoreFrenchRolls(api, 1));

    it("refuses the picking and changes nothing", async () => {
      const { catalog, run } = await readNeeds(api);
      const picked = spoil(pickingList(run.orders, catalog), { ingredientId: "plutonium", grams: 0 });
      await expectRefusal(() => api.confirmPicking({ productionDate: WEDNESDAY, picked }));
    });

    it("refuses the production and changes nothing", async () => {
      await pickTheoreticalQuantities();
      const { products } = await api.getCatalog("en");
      const rows = products.map(({ id: productId }) => ({ productId, units: 1 }));
      const produced = spoil(rows, { productId: "cake", units: 0 });
      await expectRefusal(() => api.confirmProduction({ productionDate: WEDNESDAY, produced }));
    });

    it("refuses the dispatch and changes nothing", async () => {
      await pickTheoreticalQuantities();
      await produceOrdersPlus(99_999);
      const { orders } = await api.getProductionRun();
      const dispatched = spoil(orders, { customerId: "nobody", productId: "french-roll", units: 10, originalUnits: 0 });
      await expectRefusal(() => api.confirmDispatch({ productionDate: WEDNESDAY, dispatched }));
    });
  });

  const lunch: SpecialOrder = {
    id: "lunch",
    customerName: "Company Lunch",
    deliveryDate: "2026-08-17",
    items: [
      { productId: "brigadeiro", units: 200 },
      { productId: "french-roll", units: 50 },
    ],
  };
  const saveLunch = (before: SpecialOrder | null, after: SpecialOrder | null, productionDate = WEDNESDAY) =>
    api.saveSpecialOrder({ productionDate, before, after });
  const ordersWith = async (customerId: string) =>
    (await api.getProductionRun()).orders.filter((order) => order.customerId === customerId && order.units > 0);

  it("creates, changes, removes and brings back a special order", async () => {
    const opening = await api.getSpecialOrders();
    await saveLunch(null, lunch);
    expect(await api.getSpecialOrders()).toEqual([...opening, lunch]);
    const larger = { ...lunch, items: [{ productId: "brigadeiro", units: 300 }] };
    await saveLunch(lunch, larger);
    expect(await api.getSpecialOrders()).toEqual([...opening, larger]);
    await saveLunch(larger, null);
    expect(await api.getSpecialOrders()).toEqual(opening);
    await saveLunch(null, larger);
    expect(await api.getSpecialOrders()).toEqual([...opening, larger]);
  });

  it("refuses to save over a special order that somebody else changed", async () => {
    await saveLunch(null, lunch);
    const larger = { ...lunch, items: [{ productId: "brigadeiro", units: 300 }] };
    await expect(saveLunch(null, larger)).rejects.toEqual(failure("stale-values"));
    await expect(saveLunch(larger, null)).rejects.toEqual(failure("stale-values"));
    await expect(saveLunch(lunch, larger, "2026-08-11")).rejects.toEqual(failure("stale-run"));
  });

  it.each<[string, Partial<SpecialOrder>, ApiErrorCode]>([
    ["without a customer", { customerName: " " }, "incomplete-item"],
    ["without a product", { items: [] }, "incomplete-item"],
    ["with an unknown product", { items: [{ productId: "cake", units: 1 }] }, "unknown-item"],
    ["with the same product twice", { items: [...lunch.items, ...lunch.items] }, "unknown-item"],
    ["for the day of the bake", { deliveryDate: WEDNESDAY }, "unknown-item"],
    ["for a day that is too far", { deliveryDate: "2026-10-12" }, "unknown-item"],
    ["without a delivery day", { deliveryDate: "" }, "unknown-item"],
    ["for August 32", { deliveryDate: "2026-08-32" }, "unknown-item"],
    ["for September 31", { deliveryDate: "2026-09-31" }, "unknown-item"],
  ])("refuses a special order %s and changes nothing", async (_, spoiled, code) => {
    await orderMoreFrenchRolls(api, 1);
    await expectRefusal(() => saveLunch(null, { ...lunch, ...spoiled }), code);
  });

  it.each([-1, 1.5, 100_000])("refuses %d as the quantity of a special order", async (units) => {
    const items = [...lunch.items, { productId: "chicken-coxinha", units }];
    await expect(saveLunch(null, { ...lunch, items })).rejects.toEqual(failure("invalid-number"));
  });

  it("makes a special order for the next day part of the night, with its customer", async () => {
    const tonight = { ...lunch, deliveryDate: "2026-08-13" };
    await saveLunch(null, tonight);
    expect(await ordersWith("lunch")).toMatchObject([
      { productId: "french-roll", units: 50 },
      { productId: "brigadeiro", units: 200 },
    ]);
    const { customers } = await api.getCatalog("en");
    expect(findById(customers, "lunch")).toMatchObject({ name: "Company Lunch", segment: "special-order" });
    expect(customers.map(({ id }) => id)).not.toContain("special-2");
  });

  it("keeps what each special order asked for in the night that was closed", async () => {
    await pickTheoreticalQuantities();
    await produceOrdersPlus(0);
    const { orders: dispatched } = await api.getProductionRun();
    await api.confirmDispatch({ productionDate: WEDNESDAY, dispatched });
    const asked = await ordersWith("special-1");
    const nextDay = createDemoApi({ openStorage: () => storage, now: atNoon("2026-08-13") });
    const night = (await nextDay.getPastNights()).at(-1);
    expect(night?.run.orders.filter(({ customerId, units }) => customerId === "special-1" && units > 0)).toEqual(asked);
    expect(asked).not.toEqual([]);
  });

  it("changes the special order when its line in the night changes", async () => {
    const line = { kind: "orders", customerId: "special-1" } as const;
    await setValues(api, [{ ...line, productId: "mozzarella-pizza" }, 45], [{ ...line, productId: "brigadeiro" }, 100]);
    const itemsOfTheSchool = async () =>
      (await api.getSpecialOrders()).find(({ id }) => id === "special-1")?.items ?? [];
    expect(await itemsOfTheSchool()).toEqual([
      { productId: "mozzarella-pizza", units: 45 },
      { productId: "brigadeiro", units: 100 },
    ]);
    await setValues(api, [{ ...line, productId: "mozzarella-pizza" }, 0], [{ ...line, productId: "brigadeiro" }, 0]);
    expect((await itemsOfTheSchool()).map(({ units }) => units)).toEqual([0, 0]);
  });

  it("locks the special orders of the night after picking, and leaves the others open", async () => {
    await saveLunch(null, lunch);
    const [school] = await api.getSpecialOrders();
    await pickTheoreticalQuantities();
    if (!school) throw new Error("The night has no special order");
    const cancelSchool = () => api.saveSpecialOrder({ productionDate: WEDNESDAY, before: school, after: null });
    await expect(cancelSchool()).rejects.toEqual(failure("run-locked"));
    await expect(saveLunch(lunch, { ...lunch, deliveryDate: "2026-08-13" })).rejects.toEqual(failure("run-locked"));
    await saveLunch(lunch, null);
  });

  it("keeps changes after a reload", async () => {
    await orderMoreFrenchRolls(api, 500);
    const reloaded = createDemoApi({ openStorage: () => storage, now: atNoon(WEDNESDAY) });
    expect(await reloaded.getProductionRun()).toEqual(await api.getProductionRun());
  });

  it("keeps the production date when midnight passes with the page open", async () => {
    let date = WEDNESDAY;
    const longSession = createDemoApi({ openStorage: () => storage, now: () => atNoon(date)() });
    await orderMoreFrenchRolls(longSession, 500);
    date = "2026-08-13";
    expect((await longSession.getProductionRun()).productionDate).toBe(WEDNESDAY);
  });

  it("keeps a night that is still open until noon of the next day", async () => {
    await orderMoreFrenchRolls(api, 500);
    const visitAt = (time: string) =>
      createDemoApi({ openStorage: () => storage, now: () => new Date(`${time}-03:00`) }).getProductionRun();
    expect((await visitAt("2026-08-13T00:30:00")).productionDate).toBe(WEDNESDAY);
    expect((await visitAt("2026-08-13T11:59:00")).productionDate).toBe(WEDNESDAY);
    expect((await visitAt("2026-08-13T12:00:00")).productionDate).toBe("2026-08-13");
  });

  it("starts a new day on the next visit and refuses commands from the old one", async () => {
    await orderMoreFrenchRolls(api, 500);
    const nextDay = createDemoApi({ openStorage: () => storage, now: atNoon("2026-08-13") });
    expect((await nextDay.getProductionRun()).productionDate).toBe("2026-08-13");
    await orderMoreFrenchRolls(nextDay, 500);
    await expect(api.confirmPicking({ productionDate: WEDNESDAY, picked: [] })).rejects.toEqual(failure("stale-run"));
  });

  it.each(["not json", "null", "{}", '{"version":15}', '{"version":11,"state":{}}'])(
    "starts again when the stored data is %s",
    async (value) => {
      const initialRun = await api.getProductionRun();
      await orderMoreFrenchRolls(api, 500);
      storage.corrupt(value);
      expect(await api.getProductionRun()).toEqual(initialRun);
    },
  );

  it("reports a browser that refuses to store data", async () => {
    const blocked = createDemoApi({
      openStorage: () => {
        throw new DOMException("denied", "SecurityError");
      },
      now: atNoon(WEDNESDAY),
    });
    await expect(orderMoreFrenchRolls(blocked, 1)).rejects.toEqual(failure("storage-unavailable"));
  });
});
