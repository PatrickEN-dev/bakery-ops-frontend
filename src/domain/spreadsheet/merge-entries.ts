import type { IsoDate } from "../calendar";
import { isPriceKind, targetKey } from "../data-change";
import type { Entry, LeftOut } from "./reading";
import type { LeftOutReason } from "./stored-value";

export type FoundEntry = Entry & { tableId: string; sheetName: string; tableHasFractions: boolean };

export function mergeEntries(
  entries: readonly FoundEntry[],
  covered: readonly IsoDate[],
): { merged: FoundEntry[]; leftOut: LeftOut[] } {
  const leftOut: LeftOut[] = [];
  const refuse = (reason: LeftOutReason, { sheetName, row, target, value }: FoundEntry) =>
    leftOut.push({ reason, sheetName, row, target, value });
  const groups = Map.groupBy(entries, ({ target, deliveryDate }) => `${targetKey(target)}@${deliveryDate ?? ""}`);
  const single = [...groups.values()].flatMap((group): FoundEntry[] => {
    const [first, ...others] = group;
    if (!first) return [];
    const isPrice = isPriceKind(first.target.kind);
    const agrees = others.every(
      (other) =>
        other.value === first.value &&
        (isPrice || other.tableId !== first.tableId || (other.row !== first.row && other.rowText === first.rowText)),
    );
    if (!agrees) for (const entry of group) refuse("conflict", entry);
    else for (const entry of others) refuse("repeated", entry);
    return agrees ? [first] : [];
  });

  const byTarget = Map.groupBy(single, ({ target }) => targetKey(target));
  const merged = [...byTarget.values()].flatMap((group): FoundEntry[] => {
    const [first] = group;
    if (!first) return [];
    const isDated = group.some(({ deliveryDate }) => deliveryDate !== null);
    if (isDated && group.some(({ deliveryDate }) => deliveryDate === null)) {
      for (const entry of group) refuse("conflict", entry);
      return [];
    }
    if (first.target.kind === "orders" && isDated && group.length < covered.length) {
      for (const entry of group) refuse("partial-run", entry);
      return [];
    }
    return [{ ...first, value: group.reduce((total, entry) => total + entry.value, 0) }];
  });
  return { merged, leftOut };
}
