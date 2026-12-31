import type { BakeryApi } from "@/api/bakery-api";
import { currentValue, type DataChange, type DataTarget } from "@/domain/data-change";

export type WantedValue = readonly [target: DataTarget, value: number | null];

export async function changesTo(api: BakeryApi, wanted: readonly WantedValue[]): Promise<DataChange[]> {
  const [catalog, run, planAdjustments, { balances }, history] = await Promise.all([
    api.getCatalog("en"),
    api.getProductionRun(),
    api.getPlanAdjustments(),
    api.getStock(),
    api.getHistory(),
  ]);
  const data = { catalog, run, planAdjustments, balances, history };
  return wanted.map(([target, to]) => ({ target, from: currentValue(data, target) ?? null, to }));
}

export async function setValues(api: BakeryApi, ...wanted: WantedValue[]): Promise<DataChange[]> {
  const { productionDate } = await api.getProductionRun();
  const changes = await changesTo(api, wanted);
  await api.applyChanges({ productionDate, changes });
  return changes;
}
