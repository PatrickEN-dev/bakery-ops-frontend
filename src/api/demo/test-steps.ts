import type { BakeryApi } from "@/api/bakery-api";
import type { LossDestination } from "@/domain/night-floor";
import { pickingList, unitsOf } from "@/domain/production-run";

export async function pickTheNight(api: BakeryApi) {
  const [catalog, { productionDate, orders }] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
  await api.confirmPicking({ productionDate, picked: pickingList(orders, catalog) });
}

export async function countTheNight(api: BakeryApi, counted: Readonly<Record<string, number>> = {}) {
  const [{ products }, { productionDate, orders }] = await Promise.all([api.getCatalog("en"), api.getProductionRun()]);
  const produced = products.map(({ id: productId }) => ({
    productId,
    units: counted[productId] ?? unitsOf(orders, productId),
  }));
  await api.confirmProduction({ productionDate, produced });
}

export async function dispatchTheNight(api: BakeryApi, leftOverDestination?: LossDestination) {
  const { productionDate, orders } = await api.getProductionRun();
  await api.confirmDispatch({ productionDate, dispatched: orders, leftOverDestination });
}
