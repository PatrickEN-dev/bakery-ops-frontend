import type { IsoDate } from "../calendar";
import { targetKey } from "../data-change";
import type { Entry, LeftOut } from "./reading";
import type { LeftOutReason } from "./stored-value";

export type FoundEntry = Entry & { tableId: string; sheetName: string; isConfirmed: boolean };

export function mergeEntries(
  entries: readonly FoundEntry[],
  covered: readonly IsoDate[],
  leftOut: LeftOut[],
): FoundEntry[] {
  const refuse = (reason: LeftOutReason, entry: FoundEntry, detail = entry.otherName ?? "") =>
    leftOut.push({ reason, sheetName: entry.sheetName, row: entry.row, detail });
  const groups = Map.groupBy(entries, ({ target, deliveryDate }) => `${targetKey(target)}@${deliveryDate ?? ""}`);
  const single = [...groups.values()].flatMap((group): FoundEntry[] => {
    const [first, ...others] = group;
    if (!first) return [];
    const isPrice = first.target.kind === "pack-prices" || first.target.kind === "sale-prices";
    const agrees = others.every(
      (other) =>
        other.value === first.value && (isPrice || other.tableId !== first.tableId || other.rowText === first.rowText),
    );
    if (!agrees) for (const entry of group) refuse("conflict", entry);
    else for (const entry of others) refuse("repeated", entry);
    return agrees ? [first] : [];
  });

  const orderDates = new Set(
    single.flatMap(({ target, deliveryDate }) => (target.kind === "orders" ? (deliveryDate ?? []) : [])),
  );
  const coversPart = orderDates.size > 0 && covered.some((date) => !orderDates.has(date));
  const byTarget = Map.groupBy(single, ({ target }) => targetKey(target));
  return [...byTarget.values()].flatMap((group): FoundEntry[] => {
    const [first] = group;
    if (!first) return [];
    if (coversPart && group.some(({ target, deliveryDate }) => target.kind === "orders" && deliveryDate !== null)) {
      for (const entry of group) refuse("partial-run", entry, entry.deliveryDate ?? "");
      return [];
    }
    if (group.some(({ deliveryDate }) => deliveryDate === null) && group.length > 1) {
      for (const entry of group) refuse("conflict", entry);
      return [];
    }
    const value = group.reduce((total, entry) => total + entry.value, 0);
    return [{ ...first, value }];
  });
}
