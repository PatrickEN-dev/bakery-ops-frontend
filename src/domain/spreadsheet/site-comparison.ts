import { currentValue, isAcceptedValue, isLocked, targetKey, type CurrentData, type DataTarget } from "../data-change";
import type { ImportContext } from "./import-context";
import type { FoundEntry } from "./merge-entries";
import type { LeftOut } from "./reading";
import { incompleteAnswers, refusalOfAnswer } from "./sales-answers";
import { EXPORTED_VALUES_SHEET, textOf, type Sheet } from "./sheet";
import type { LeftOutReason } from "./stored-value";

export type Comparison = FoundEntry & {
  from: number | null;
  shownFrom: number;
  isEqual: boolean;
  isAsExported: boolean;
};

export function compareWithSite(
  entries: readonly FoundEntry[],
  sheets: readonly Sheet[],
  context: ImportContext,
): { compared: Comparison[]; leftOut: LeftOut[] } {
  const { current } = context;
  const exported = exportedBefore(sheets);
  const compared: Comparison[] = [];
  const leftOut: LeftOut[] = [];
  const refuse = (reason: LeftOutReason, { target, value, sheetName, row }: FoundEntry) =>
    leftOut.push({ reason, sheetName, row, target, value });
  for (const entry of entries) {
    const { target, value } = entry;
    const from = currentValue(current, target);
    const shownFrom = from ?? suggestedUnits(target, context);
    const isEqual = value === (target.kind === "sales" ? from : shownFrom);
    const refusal = isEqual ? null : refusalOf(target, value, current);
    if (from === undefined) refuse(target.kind === "sales" ? "not-delivered" : "unknown-name", entry);
    else if (refusal) refuse(refusal, entry);
    else compared.push({ ...entry, from, shownFrom, isEqual, isAsExported: exported.get(targetKey(target)) === value });
  }
  const incomplete = incompleteAnswers(compared, current.history);
  for (const entry of incomplete) refuse("incomplete-answer", entry);
  return { compared: compared.filter((entry) => !incomplete.includes(entry)), leftOut };
}

function refusalOf(target: DataTarget, value: number, current: CurrentData): LeftOutReason | null {
  if (!isAcceptedValue(target.kind, value)) return "out-of-range";
  if (isLocked(target, current.run)) return "locked";
  return target.kind === "sales" ? refusalOfAnswer(target, value, current.history) : null;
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
