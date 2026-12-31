import { describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import { coveredDeliveries, type IsoDate } from "@/domain/calendar";
import { dispatchedUnits } from "@/domain/history";
import { cartSteps } from "@/domain/night-floor";
import { racksOfNight, shortDeliveries, type PastNight } from "@/domain/past-night";
import { pickingList, totalUnits, unitsOf } from "@/domain/production-run";
import { createDemoApi } from "./demo-api";

const WEDNESDAY = "2026-08-12";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
  };
}

function visitOn(date: IsoDate, storage = memoryStorage()): BakeryApi {
  return createDemoApi({ openStorage: () => storage, now: () => new Date(`${date}T12:00:00-03:00`) });
}

async function closeTheNight(api: BakeryApi) {
  const { productionDate, orders } = await api.getProductionRun();
  const picked = pickingList(orders, await api.getCatalog("en"));
  await api.confirmPicking({ productionDate, picked });
  const products = [...new Set(orders.map(({ productId }) => productId))];
  const produced = products.map((productId) => ({ productId, units: unitsOf(orders, productId) }));
  await api.confirmProduction({ productionDate, produced });
  await api.confirmDispatch({ productionDate, dispatched: orders });
  return orders;
}

const datesOf = (nights: readonly PastNight[]) => nights.map(({ run }) => run.productionDate);

describe("past nights of the demo", () => {
  it("knows the 14 nights before the first visit, without the Sundays", async () => {
    const nights = await visitOn(WEDNESDAY).getPastNights();
    expect(datesOf(nights)).toHaveLength(14);
    expect(datesOf(nights)).toEqual(datesOf(nights).toSorted());
    expect(datesOf(nights).at(0)).toBe("2026-07-27");
    expect(datesOf(nights).at(-1)).toBe("2026-08-11");
  });

  it("tells the same nights every time", async () => {
    expect(await visitOn(WEDNESDAY).getPastNights()).toEqual(await visitOn(WEDNESDAY).getPastNights());
  });

  it("agrees with the history and with the losses of the deliveries", async () => {
    const api = visitOn(WEDNESDAY);
    const [nights, history, losses, { products }] = await Promise.all([
      api.getPastNights(),
      api.getHistory(),
      api.getPastLosses(),
      api.getCatalog("en"),
    ]);
    for (const { run } of nights.slice(0, -1)) {
      const dates = coveredDeliveries(run.productionDate);
      for (const { id } of products) {
        const about = `${run.productionDate} ${id}`;
        const isFromTheNight = (line: { deliveryDate: IsoDate; productId: string }) =>
          line.productId === id && dates.includes(line.deliveryDate);
        const shipped = history.filter(isFromTheNight).reduce((total, record) => total + dispatchedUnits(record), 0);
        const lost = totalUnits(losses.filter(isFromTheNight));
        expect(unitsOf(run.dispatched, id), about).toBe(shipped);
        expect(unitsOf([...run.produced, ...(run.losses ?? [])], id), about).toBe(shipped + lost);
      }
    }
  });

  it.each(["2026-08-12", "2026-08-15", "2026-09-07", "2026-12-26", "2027-02-10"])(
    "has a few nights with a problem before %s",
    async (date) => {
      const nights = await visitOn(date).getPastNights();
      const shortNights = nights.filter(({ run }) => shortDeliveries(run).length > 0);
      expect([2, 3]).toContain(shortNights.length);
      expect([1, 2]).toContain(nights.filter(({ floor }) => floor.stops.length > 0).length);
    },
  );

  it("writes every rack in the order of the work and with temperatures the oven accepts", async () => {
    const { products } = await visitOn(WEDNESDAY).getCatalog("en");
    for (const night of await visitOn(WEDNESDAY).getPastNights()) {
      for (const { cart, lot, readings } of racksOfNight(night, products)) {
        expect(
          readings.map(({ step }) => step),
          lot,
        ).toEqual(cartSteps(cart.baking));
        expect(
          readings.map(({ at }) => at),
          lot,
        ).toEqual(readings.map(({ at }) => at).toSorted());
      }
    }
  });

  it("picked for yesterday what left the stock", async () => {
    const api = visitOn(WEDNESDAY);
    const { movements } = await api.getStock();
    const [yesterday] = (await api.getPastNights()).slice(-1);
    const left = movements.flatMap((movement) =>
      "ingredientId" in movement && movement.kind === "picking" ? [movement] : [],
    );
    expect(left.length).toBeGreaterThan(0);
    for (const { ingredientId, grams } of left) {
      expect(yesterday?.run.picked.find((item) => item.ingredientId === ingredientId)?.grams).toBe(-grams);
    }
  });

  it("keeps a night that was closed and fills the ones the visitor missed", async () => {
    const storage = memoryStorage();
    const orders = await closeTheNight(visitOn(WEDNESDAY, storage));
    const nights = await visitOn("2026-08-14", storage).getPastNights();
    expect(datesOf(nights).slice(-3)).toEqual(["2026-08-11", WEDNESDAY, "2026-08-13"]);
    expect(nights.find(({ run }) => run.productionDate === WEDNESDAY)?.run.orders).toEqual(orders);
  });
});
