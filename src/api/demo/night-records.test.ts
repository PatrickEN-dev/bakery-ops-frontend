import { beforeEach, describe, expect, it } from "vitest";
import type { ApiErrorCode } from "@/api/api-error";
import type { BakeryApi } from "@/api/bakery-api";
import { blockedBread } from "@/domain/blocked-bread";
import type { BreadLoss, Departure } from "@/domain/night-floor";
import { ovenProgram } from "@/domain/oven-program";
import { pickingList, unitsOf } from "@/domain/production-run";
import { createDemoApi } from "./demo-api";

const WEDNESDAY = "2026-08-12";
const failure = (code: ApiErrorCode) => expect.objectContaining({ code });

const held: BreadLoss = {
  id: "loss-1",
  productId: "french-roll",
  units: 480,
  cause: "suspect",
  destination: "held",
  cartNumber: 2,
};
const departure: Departure = {
  routeId: "route-1",
  deliveryDate: "2026-08-13",
  driver: "",
  at: "2026-08-13T07:35:00.000Z",
};

let stored: string | null;
let api: BakeryApi;

const visitOn = (date: string) =>
  createDemoApi({
    openStorage: () => ({ getItem: () => stored, setItem: (_, text) => void (stored = text) }),
    now: () => new Date(`${date}T12:00:00-03:00`),
  });

async function pick(signedBy?: string) {
  const [catalog, run] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
  await api.confirmPicking({ productionDate: WEDNESDAY, picked: pickingList(run.orders, catalog), signedBy });
}

async function produce(signedBy?: string) {
  const [{ products }, { orders }, { losses }] = await Promise.all([
    api.getCatalog("en"),
    api.getProductionRun(),
    api.getNightFloor(),
  ]);
  const produced = products.map(({ id: productId }) => ({
    productId,
    units: unitsOf(orders, productId) - unitsOf(losses, productId),
  }));
  await api.confirmProduction({ productionDate: WEDNESDAY, produced, signedBy });
}

async function dispatch(signedBy?: string) {
  const { orders } = await api.getProductionRun();
  const { losses } = await api.getNightFloor();
  const dispatched = orders.map((order) => ({
    ...order,
    units: order.customerId === "arco" ? order.units - unitsOf(losses, order.productId) : order.units,
  }));
  await api.confirmDispatch({ productionDate: WEDNESDAY, dispatched, signedBy });
}

const save = (before: BreadLoss | null, after: BreadLoss | null) =>
  api.saveBreadLoss({ productionDate: WEDNESDAY, before, after });

beforeEach(() => {
  stored = null;
  api = visitOn(WEDNESDAY);
});

describe("where lost bread goes", () => {
  it.each([
    ["suspect", "loose"],
    ["suspect", "crumbs"],
    ["dough", "donation"],
    ["overproofed", "loose"],
  ] as const)("refuses bread lost as %s in %s", async (cause, destination) => {
    await pick();
    await expect(save(null, { ...held, cause, destination })).rejects.toEqual(failure("wrong-destination"));
    expect((await api.getNightFloor()).losses).toEqual([]);
  });
});

describe("the decision about blocked bread", () => {
  const decide = (before: "released" | "discarded" | null, after: "released" | "discarded" | null, lossId = held.id) =>
    api.decideHeldBread({ productionDate: WEDNESDAY, lossId, before, after });

  it("waits for the count, because until then the loss itself is corrected", async () => {
    await pick();
    await save(null, held);
    await expect(decide(null, "released")).rejects.toEqual(failure("stage-out-of-order"));
  });

  it("is written with its hour and can be undone, also in the nights after it", async () => {
    await pick();
    await save(null, held);
    await produce();
    await dispatch();
    api = visitOn("2026-08-14");
    const lossesOfTheNight = async () =>
      (await api.getPastNights()).find(({ run }) => run.productionDate === WEDNESDAY)?.floor.losses;
    expect(await lossesOfTheNight()).toEqual([held]);
    await decide(null, "discarded");
    expect(await lossesOfTheNight()).toEqual([
      { ...held, decision: { outcome: "discarded", at: "2026-08-14T15:00:00.000Z" } },
    ]);
    await expect(decide(null, "released")).rejects.toEqual(failure("stale-values"));
    await decide("discarded", null);
    expect(await lossesOfTheNight()).toEqual([held]);
  });

  it("is refused for bread that is not blocked", async () => {
    await pick();
    await save(null, { ...held, destination: "discard" });
    await produce();
    await expect(decide(null, "released")).rejects.toEqual(failure("unknown-item"));
    await expect(decide(null, "released", "another")).rejects.toEqual(failure("unknown-item"));
  });

  it("finds the same racks after the night is closed, with the special orders of that night", async () => {
    await pick();
    await save(null, held);
    const [{ products }, run, plant, floor] = await Promise.all([
      api.getCatalog("en"),
      api.getProductionRun(),
      api.getPlant(),
      api.getNightFloor(),
    ]);
    const tonight = blockedBread([{ run, floor, plant }], products);
    await produce();
    await dispatch();
    const night = (await api.getPastNights()).at(-1);
    expect(night && ovenProgram(night.run, products, night.plant)).toEqual(ovenProgram(run, products, plant));
    expect(blockedBread(await api.getPastNights(), products)).toEqual(tonight);
  });
});

describe("the departure of a route", () => {
  const leave = (before: Departure | null, after: Departure | null) =>
    api.saveDeparture({ productionDate: WEDNESDAY, before, after });

  it("is kept, corrected and removed, also after the night is closed", async () => {
    await pick();
    await produce();
    await leave(null, departure);
    await dispatch();
    const withDriver = { ...departure, driver: "Caio" };
    await leave(departure, withDriver);
    expect((await api.getNightFloor()).departures).toEqual([withDriver]);
    await expect(leave(departure, null)).rejects.toEqual(failure("stale-values"));
    await leave(withDriver, null);
    expect((await api.getNightFloor()).departures).toEqual([]);
  });

  it("keeps the picking and the routes as they are until it is removed", async () => {
    await pick();
    await produce();
    await leave(null, departure);
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    const plant = await api.getPlant();
    const withoutRoutes = { ...plant, routes: [] };
    await expect(api.reopenLastStep({ productionDate: WEDNESDAY })).rejects.toEqual(failure("night-started"));
    await expect(api.savePlant({ before: plant, after: withoutRoutes })).rejects.toEqual(failure("night-started"));
    await leave(departure, null);
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    expect((await api.getProductionRun()).stage).toBe("open");
  });

  it("is refused before the picking, for an unknown route and for a name that is too long", async () => {
    await expect(leave(null, departure)).rejects.toEqual(failure("stage-out-of-order"));
    await pick();
    await expect(leave(null, { ...departure, routeId: "moon" })).rejects.toEqual(failure("unknown-item"));
    await expect(leave(null, { ...departure, deliveryDate: "2026-08-14" })).rejects.toEqual(failure("unknown-item"));
    await expect(leave(null, { ...departure, at: "soon" })).rejects.toEqual(failure("unknown-item"));
    await expect(leave(null, { ...departure, driver: "x".repeat(41) })).rejects.toEqual(failure("name-too-long"));
  });
});

describe("who confirms", () => {
  it("is kept for each step and leaves with the step that is reopened", async () => {
    await pick("Ana");
    await produce();
    await dispatch("Caio");
    expect((await api.getNightFloor()).signatures).toEqual([
      { step: "picking", by: "Ana" },
      { step: "dispatch", by: "Caio" },
    ]);
    await api.reopenLastStep({ productionDate: WEDNESDAY });
    expect((await api.getNightFloor()).signatures).toEqual([{ step: "picking", by: "Ana" }]);
  });

  it("cannot be longer than a name", async () => {
    await expect(pick("x".repeat(41))).rejects.toEqual(failure("name-too-long"));
    expect((await api.getProductionRun()).stage).toBe("open");
  });
});

describe("the cleaning", () => {
  const clean = (isDone: boolean) => api.recordCleaning({ productionDate: WEDNESDAY, area: "oven", isDone });

  it("is marked only on the closed night, with its hour, and can be unmarked", async () => {
    await pick();
    await produce();
    await expect(clean(true)).rejects.toEqual(failure("stage-out-of-order"));
    await dispatch();
    await clean(true);
    expect((await api.getNightFloor()).cleaning).toEqual([{ area: "oven", at: "2026-08-12T15:00:00.000Z" }]);
    await expect(clean(true)).rejects.toEqual(failure("stale-values"));
    await clean(false);
    expect((await api.getNightFloor()).cleaning).toEqual([]);
  });
});
