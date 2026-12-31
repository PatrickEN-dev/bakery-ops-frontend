import { describe, expect, it } from "vitest";
import { ApiError, type ApiErrorCode } from "@/api/api-error";
import type { BakeryApi } from "@/api/bakery-api";
import { USUAL_WORK_DAYS, type IsoDate, type WorkDays } from "@/domain/calendar";
import { deliveryTo } from "@/domain/leftovers";
import { pickingList, unitsOf } from "@/domain/production-run";
import { createDemoApi } from "./demo-api";
import { setValues } from "./test-changes";

const WEDNESDAY = "2026-08-12";
const THURSDAY = "2026-08-13";
const SATURDAY = "2026-08-15";
const SUNDAY = "2026-08-16";
const MONDAY = "2026-08-17";
const TUESDAY = "2026-08-18";

const truck = { routeId: "route-1", driver: "Bento" };

const everyNight: WorkDays = { restWeekdays: [], otherDates: [] };
const closedOnMondays: WorkDays = { restWeekdays: [0, 1], otherDates: [] };
const closedOn = (date: IsoDate): WorkDays => ({ restWeekdays: [0], otherDates: [{ date, isClosed: true }] });

function openBakery(date: IsoDate) {
  let saved: string | null = null;
  const openStorage = () => ({ getItem: () => saved, setItem: (_: string, text: string) => void (saved = text) });
  const visitAt = (moment: string) => createDemoApi({ openStorage, now: () => new Date(`${moment}:00-03:00`) });
  const visitOn = (day: IsoDate) => visitAt(`${day}T12:00`);
  return { api: visitOn(date), visitOn, visitAt };
}

async function closeTheNight(api: BakeryApi) {
  const [catalog, { productionDate, orders }] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
  const produced = catalog.products.map(({ id: productId }) => ({ productId, units: unitsOf(orders, productId) }));
  await api.confirmPicking({ productionDate, picked: pickingList(orders, catalog) });
  await api.confirmProduction({ productionDate, produced });
  await api.confirmDispatch({ productionDate, dispatched: orders });
}

async function fillTheStock(api: BakeryApi) {
  const { ingredients } = await api.getCatalog("en");
  await setValues(api, ...ingredients.map(({ id }) => [{ kind: "stock", ingredientId: id }, 2_000_000] as const));
}

async function nightOf(api: BakeryApi) {
  const { productionDate, deliveryDates } = await api.getProductionRun();
  return { productionDate, deliveryDates };
}

const failure = (code: ApiErrorCode) => new ApiError(code);

describe("the production days", () => {
  it("start with the usual ones and change only over what the person saw", async () => {
    const { api } = openBakery(WEDNESDAY);
    expect(await api.getWorkDays()).toEqual(USUAL_WORK_DAYS);
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: everyNight });
    const late = api.saveWorkDays({ before: USUAL_WORK_DAYS, after: closedOnMondays });
    await expect(late).rejects.toEqual(failure("stale-values"));
    expect(await api.getWorkDays()).toEqual(everyNight);
  });

  it.each<[string, WorkDays, ApiErrorCode]>([
    ["a week without a night", { restWeekdays: [0, 1, 2, 3, 4, 5, 6], otherDates: [] }, "unknown-item"],
    ["a weekday that does not exist", { restWeekdays: [7], otherDates: [] }, "invalid-number"],
    ["a weekday twice", { restWeekdays: [0, 0], otherDates: [] }, "unknown-item"],
    ["an empty date", closedOn(""), "unknown-item"],
    ["a date that does not exist", closedOn("2026-02-30"), "unknown-item"],
    ["the next night, which the open one counts on", closedOn(THURSDAY), "unknown-item"],
  ])("refuse %s", async (_, after, code) => {
    const { api } = openBakery(WEDNESDAY);
    await expect(api.saveWorkDays({ before: USUAL_WORK_DAYS, after })).rejects.toEqual(failure(code));
    expect(await api.getWorkDays()).toEqual(USUAL_WORK_DAYS);
  });

  it("never change the open night nor the invented past", async () => {
    const { api } = openBakery(SATURDAY);
    const readAll = () =>
      Promise.all([api.getProductionRun(), api.getPastNights(), api.getHistory(), api.getSpecialOrders()]);
    const before = await readAll();
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: everyNight });
    expect(await readAll()).toEqual(before);
    expect(before[0].deliveryDates).toEqual([SUNDAY, MONDAY]);
  });
});

describe("the later delivery of a night", () => {
  async function closeSaturday() {
    const bakery = openBakery(SATURDAY);
    await closeTheNight(bakery.api);
    return bakery;
  }

  it("leaves when its day comes, also after the next night has opened", async () => {
    const { api, visitAt } = await closeSaturday();
    const monday = { ...truck, deliveryDate: MONDAY, at: "2026-08-17T07:35:00.000Z" };
    const early = api.saveDeparture({ productionDate: SATURDAY, before: null, after: monday });
    await expect(early).rejects.toEqual(failure("unknown-item"));
    const later = visitAt(`${MONDAY}T04:35`);
    expect((await later.getProductionRun()).productionDate).toBe(MONDAY);
    await later.saveDeparture({ productionDate: SATURDAY, before: null, after: monday });
    expect((await later.getPastNights()).at(-1)?.floor.departures).toEqual([monday]);
    expect((await later.getNightFloor()).departures).toEqual([]);
    const unknown = later.saveDeparture({ productionDate: "2026-08-01", before: null, after: monday });
    await expect(unknown).rejects.toEqual(failure("stale-run"));
  });

  it("has nothing left over before its day comes", async () => {
    const { visitAt, visitOn } = await closeSaturday();
    const answer = async (api: BakeryApi, deliveryDate: IsoDate) => {
      const delivery = { deliveryDate, customerId: "arco" };
      const received = deliveryTo(await api.getHistory(), delivery)?.received ?? [];
      const after = received.map(({ productId }) => ({ productId, units: 0 }));
      await api.recordLeftovers({ ...delivery, productionDate: MONDAY, before: null, after });
    };
    const sunday = visitAt(`${SUNDAY}T13:00`);
    await expect(answer(sunday, MONDAY)).rejects.toEqual(failure("unknown-item"));
    const sold = { kind: "sales", deliveryDate: MONDAY, customerId: "arco", productId: "french-roll" } as const;
    const changes = [{ target: sold, from: null, to: 1 }];
    await expect(sunday.applyChanges({ productionDate: MONDAY, changes })).rejects.toEqual(failure("unknown-item"));
    await answer(sunday, SUNDAY);
    await answer(visitOn(MONDAY), MONDAY);
  });
});

describe("the reason of a changed plan", () => {
  it("follows its plan to the night that bakes it, and comes back with the undo", async () => {
    const { api } = openBakery(WEDNESDAY);
    const target = { kind: "plan", deliveryDate: MONDAY, productId: "french-roll" } as const;
    await api.applyChanges({
      productionDate: WEDNESDAY,
      changes: [{ target, from: null, to: 5_000 }],
      planNote: { night: SATURDAY, before: "", after: "Fair on Monday" },
    });
    const noteOn = (night: IsoDate) => [{ night, text: "Fair on Monday" }];
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: everyNight });
    expect(await api.getPlanNotes()).toEqual(noteOn(SUNDAY));
    await api.saveWorkDays({ before: everyNight, after: USUAL_WORK_DAYS });
    expect(await api.getPlanNotes()).toEqual(noteOn(SATURDAY));
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: closedOn(SATURDAY) });
    expect(await api.getPlanNotes()).toEqual(noteOn("2026-08-14"));
  });
});

describe("the night that opens next", () => {
  it("is Sunday in a bakery that works on Sunday, and bakes for Monday only", async () => {
    const { api, visitOn } = openBakery("2026-08-14");
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: everyNight });
    await closeTheNight(api);
    const saturday = visitOn(SATURDAY);
    expect(await nightOf(saturday)).toEqual({ productionDate: SATURDAY, deliveryDates: [SUNDAY] });
    await closeTheNight(saturday);
    expect(await nightOf(visitOn(SUNDAY))).toEqual({ productionDate: SUNDAY, deliveryDates: [MONDAY] });
  });

  it("waits for the day after what the open night already covers", async () => {
    const { api, visitOn } = openBakery(SATURDAY);
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: everyNight });
    await closeTheNight(api);
    expect(await nightOf(visitOn(SUNDAY))).toEqual({ productionDate: MONDAY, deliveryDates: [TUESDAY] });
  });

  it("never opens on a day of rest, and the night before covers three days", async () => {
    const { api, visitOn } = openBakery("2026-08-14");
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: closedOnMondays });
    await closeTheNight(api);
    const saturday = visitOn(SATURDAY);
    expect(await nightOf(saturday)).toEqual({ productionDate: SATURDAY, deliveryDates: [SUNDAY, MONDAY, TUESDAY] });
    await fillTheStock(saturday);
    await closeTheNight(saturday);
    const monday = visitOn(MONDAY);
    expect(await nightOf(monday)).toEqual({ productionDate: TUESDAY, deliveryDates: ["2026-08-19"] });
    const nights = (await monday.getPastNights()).map(({ run }) => run.productionDate);
    expect(nights.slice(-2)).toEqual(["2026-08-14", SATURDAY]);
  });

  it("stays open until noon even when its weekday becomes a rest", async () => {
    const { api, visitOn, visitAt } = openBakery(SATURDAY);
    await closeTheNight(api);
    const monday = visitOn(MONDAY);
    await monday.saveWorkDays({ before: USUAL_WORK_DAYS, after: closedOnMondays });
    expect(await nightOf(visitAt(`${MONDAY}T23:00`))).toMatchObject({ productionDate: MONDAY });
    expect(await nightOf(visitAt(`${TUESDAY}T11:00`))).toMatchObject({ productionDate: MONDAY });
    expect(await nightOf(visitAt(`${TUESDAY}T13:00`))).toMatchObject({ productionDate: TUESDAY });
  });

  it("keeps the special orders and the plan of the days that moved to it", async () => {
    const { api, visitOn } = openBakery(WEDNESDAY);
    const friday = "2026-08-14";
    const party = {
      id: "party",
      customerName: "Party",
      deliveryDate: SATURDAY,
      items: [{ productId: "brigadeiro", units: 300 }],
    };
    const planned = { kind: "plan", deliveryDate: SATURDAY, productId: "french-roll" } as const;
    await api.saveSpecialOrder({ productionDate: WEDNESDAY, before: null, after: party });
    await api.applyChanges({ productionDate: WEDNESDAY, changes: [{ target: planned, from: null, to: 9_000 }] });
    await api.saveWorkDays({ before: USUAL_WORK_DAYS, after: closedOn(friday) });
    await closeTheNight(api);
    const thursday = visitOn(THURSDAY);
    const { deliveryDates, orders } = await thursday.getProductionRun();
    expect(deliveryDates).toEqual([friday, SATURDAY]);
    expect(orders).toContainEqual(expect.objectContaining({ customerId: "party", units: 300 }));
    const { quantities } = await thursday.getOpeningPlan();
    expect(quantities).toContainEqual({ productId: "french-roll", units: 9_000 });
  });
});
