import { currentValue, isAcceptedValue, targetKey, type DataTarget } from "../data-change";
import type { ImportContext } from "./import-context";
import type { FoundEntry } from "./merge-entries";
import type { LeftOut } from "./reading";
import { EXPORTED_VALUES_SHEET, textOf, type Sheet } from "./sheet";

export type Comparison = FoundEntry & { from: number | null; shownFrom: number; isAsExported: boolean };

export function compareWithSite(
  entries: readonly FoundEntry[],
  sheets: readonly Sheet[],
  context: ImportContext,
): { compared: Comparison[]; leftOut: LeftOut[] } {
  const { current } = context;
  const exported = exportedBefore(sheets);
  const compared: Comparison[] = [];
  const leftOut: LeftOut[] = [];
  for (const entry of entries) {
    const { target, value, sheetName, row } = entry;
    const from = currentValue(current, target);
    const shownFrom = from ?? suggestedUnits(target, context);
    const isEqual = value === shownFrom;
    const refuse = (reason: LeftOut["reason"]) => leftOut.push({ reason, sheetName, row, target, value });
    if (from === undefined) refuse("unknown-name");
    else if (!isEqual && !isAcceptedValue(target.kind, value)) refuse("out-of-range");
    else if (!isEqual && target.kind === "orders" && current.run.stage !== "open") refuse("locked");
    else compared.push({ ...entry, from, shownFrom, isAsExported: exported.get(targetKey(target)) === value });
  }
  return { compared, leftOut };
}

function exportedBefore(sheets: readonly Sheet[]): ReadonlyMap<string, number> {
  const rows = sheets.find(({ name }) => name === EXPORTED_VALUES_SHEET)?.rows ?? [];
  return new Map(
    rows.flatMap(({ cells: [key, value] }) => (value?.kind === "number" ? [[textOf(key), value.number] as const] : [])),
  );
}

function suggestedUnits(target: DataTarget, { plannedDeliveries }: ImportContext): number {
  if (target.kind !== "plan") return 0;
  const day = plannedDeliveries.find(({ deliveryDate }) => deliveryDate === target.deliveryDate);
  return day?.quantities.find(({ productId }) => productId === target.productId)?.suggestedUnits ?? 0;
}
