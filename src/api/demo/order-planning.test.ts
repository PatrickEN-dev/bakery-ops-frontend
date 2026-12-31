import { describe, expect, it } from "vitest";
import { ApiError, type ApiErrorCode } from "@/api/api-error";
import type { BakeryApi } from "@/api/bakery-api";
import { pickingList, totalUnits, unitsOf } from "@/domain/production-run";
import type { SpecialOrder } from "@/domain/special-order";
import { createDemoApi } from "./demo-api";

const WEDNESDAY = "2026-08-12";
const THURSDAY = "2026-08-13";

function openBakery() {
  let saved: string | null = null;
  const openStorage = () => ({ getItem: () => saved, setItem: (_: string, text: string) => void (saved = text) });
  const visitOn = (date: string) => createDemoApi({ openStorage, now: () => new Date(`${date}T12:00:00-03:00`) });
  return { api: visitOn(WEDNESDAY), visitOn };
}

async function closeTheNight(api: BakeryApi) {
  const [catalog, { productionDate, orders }] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
  const produced = catalog.products.map(({ id: productId }) => ({ productId, units: unitsOf(orders, productId) }));
  await api.confirmPicking({ productionDate, picked: pickingList(orders, catalog) });
  await api.confirmProduction({ productionDate, produced });
  await api.confirmDispatch({ productionDate, dispatched: orders });
}

const failure = (code: ApiErrorCode) => new ApiError(code);

const rolls = (deliveryDate: string, isReplaced: boolean): SpecialOrder => ({
  id: "ahead",
  customerName: "Hotel Farol de Papel",
  deliveryDate,
  items: [{ productId: "french-roll", units: 900 }],
  usualOrder: { customerId: "farol", isReplaced },
});

describe("the closing time of the orders", () => {
  it("starts at 13:00 and changes only over the time that the person saw", async () => {
    const { api, visitOn } = openBakery();
    expect(await api.getOrderDeadline()).toEqual({ closesAt: 780, lateOrdersAcceptedOn: null });
    await api.saveClosingTime({ before: 780, after: 900 });
    await expect(api.saveClosingTime({ before: 780, after: 840 })).rejects.toEqual(failure("stale-values"));
    await closeTheNight(api);
    expect(await visitOn(THURSDAY).getOrderDeadline()).toMatchObject({ closesAt: 900 });
  });

  it.each([-1, 0.5, 1_440])("refuses %d as a time of the day", async (after) => {
    const { api } = openBakery();
    await expect(api.saveClosingTime({ before: 780, after })).rejects.toEqual(failure("invalid-number"));
  });

  it("remembers that the late orders of the night were accepted", async () => {
    const { api } = openBakery();
    await api.acceptLateOrders({ productionDate: WEDNESDAY });
    expect(await api.getOrderDeadline()).toMatchObject({ lateOrdersAcceptedOn: WEDNESDAY });
    await expect(api.acceptLateOrders({ productionDate: THURSDAY })).rejects.toEqual(failure("stale-run"));
  });
});

describe("an order of a regular customer in the place of the usual one", () => {
  const openWith = async (deliveryDate: string, isReplaced: boolean) => {
    const bakery = openBakery();
    const after = rolls(deliveryDate, isReplaced);
    const save = (before: SpecialOrder | null, next: SpecialOrder | null) =>
      bakery.api.saveSpecialOrder({ productionDate: WEDNESDAY, before, after: next });
    const before = await bakery.api.getProductionRun();
    await save(null, after);
    return { ...bakery, after, save, before };
  };
  const linesOf = async (api: BakeryApi, customerId: string) =>
    (await api.getProductionRun()).orders.filter((order) => order.customerId === customerId && order.units > 0);

  it("asks for the answer and for a customer that exists", async () => {
    const { api } = openBakery();
    const save = (after: SpecialOrder) => api.saveSpecialOrder({ productionDate: WEDNESDAY, before: null, after });
    const { usualOrder, ...unanswered } = rolls(THURSDAY, true);
    await expect(save(unanswered)).rejects.toEqual(failure("incomplete-item"));
    const unknown = { ...unanswered, usualOrder: { ...usualOrder, customerId: "nobody", isReplaced: true } };
    await expect(save(unknown)).rejects.toEqual(failure("unknown-item"));
  });

  it("changes the line of the customer tonight and gives it back when it is canceled", async () => {
    const { api, after, save, before } = await openWith(THURSDAY, true);
    expect(await linesOf(api, "farol")).toMatchObject([{ productId: "french-roll", units: 900 }]);
    expect(await linesOf(api, "ahead")).toEqual([]);
    expect((await api.getCatalog("en")).customers.map(({ id }) => id)).not.toContain("ahead");
    await save(after, null);
    expect(await api.getProductionRun()).toEqual(before);
  });

  it("follows the numbers that somebody types in the orders of the night", async () => {
    const { api } = await openWith(THURSDAY, true);
    const target = { kind: "orders", customerId: "farol", productId: "french-roll" } as const;
    await api.applyChanges({ productionDate: WEDNESDAY, changes: [{ target, from: 900, to: 950 }] });
    const [ahead] = (await api.getSpecialOrders()).filter(({ id }) => id === "ahead");
    expect(ahead?.items).toEqual([{ productId: "french-roll", units: 950 }]);
  });

  it("is what the customer gets when that night opens, once", async () => {
    const { api, visitOn } = await openWith("2026-08-14", true);
    await closeTheNight(api);
    const nextDay = visitOn(THURSDAY);
    expect(await linesOf(nextDay, "farol")).toMatchObject([{ productId: "french-roll", units: 900 }]);
    expect(await linesOf(nextDay, "ahead")).toEqual([]);
  });

  it("stays apart from the usual order when it comes on top of it", async () => {
    const { api, visitOn } = await openWith("2026-08-14", false);
    await closeTheNight(api);
    const nextDay = visitOn(THURSDAY);
    expect(await linesOf(nextDay, "ahead")).toMatchObject([{ productId: "french-roll", units: 900 }]);
    expect(totalUnits(await linesOf(nextDay, "farol"))).toBeGreaterThan(0);
  });
});

describe("the plan of a night", () => {
  const planned = { kind: "plan", deliveryDate: "2026-08-14", productId: "french-roll" } as const;

  it("is kept when the night opens, with the hand of who changed it", async () => {
    const { api, visitOn } = openBakery();
    expect(await api.getOpeningPlan()).toMatchObject({ isByHand: false });
    await api.applyChanges({ productionDate: WEDNESDAY, changes: [{ target: planned, from: null, to: 9_000 }] });
    await closeTheNight(api);
    const plan = await visitOn(THURSDAY).getOpeningPlan();
    expect(plan.isByHand).toBe(true);
    expect(plan.quantities).toContainEqual({ productId: "french-roll", units: 9_000 });
  });

  it("keeps why it changed until that night opens", async () => {
    const { api, visitOn } = openBakery();
    const save = (before: string, after: string, night = THURSDAY) =>
      api.applyChanges({ productionDate: WEDNESDAY, changes: [], planNote: { night, before, after } });
    await save("", "Town fair");
    await save("", "Holiday market", "2026-08-14");
    await expect(save("", "Rain")).rejects.toEqual(failure("stale-values"));
    await expect(save("", "Too late", WEDNESDAY)).rejects.toEqual(failure("unknown-item"));
    expect(await api.getPlanNotes()).toHaveLength(2);
    await closeTheNight(api);
    expect(await visitOn(THURSDAY).getPlanNotes()).toEqual([{ night: "2026-08-14", text: "Holiday market" }]);
  });
});

describe("the routes of the plant", () => {
  it.each<[string, (ids: string[]) => string[], ApiErrorCode]>([
    ["a stop twice", (ids) => [...ids, ...ids.slice(0, 1)], "unknown-item"],
    ["an unknown customer", (ids) => [...ids, "nobody"], "unknown-item"],
  ])("refuses %s", async (_, spoil, code) => {
    const { api } = openBakery();
    const before = await api.getPlant();
    const routes = before.routes.map((route) => ({ ...route, customerIds: spoil(route.customerIds) }));
    await expect(api.savePlant({ before, after: { ...before, routes } })).rejects.toEqual(failure(code));
  });
});
