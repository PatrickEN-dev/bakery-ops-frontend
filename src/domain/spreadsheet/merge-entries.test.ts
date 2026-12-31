import { describe, expect, it } from "vitest";
import type { IsoDate } from "../calendar";
import type { DataTarget } from "../data-change";
import { mergeEntries, type FoundEntry } from "./merge-entries";

const SUNDAY = "2027-03-14";
const MONDAY = "2027-03-15";

const order: DataTarget = { kind: "orders", customerId: "moon", productId: "roll" };
const otherOrder: DataTarget = { kind: "orders", customerId: "harbor", productId: "roll" };
const price: DataTarget = { kind: "sale-prices", productId: "roll" };

function entry(target: DataTarget, value: number, row: number, more: Partial<FoundEntry> = {}): FoundEntry {
  return {
    target,
    value,
    row,
    deliveryDate: null,
    rowText: `${row}`,
    otherName: null,
    tableId: "a",
    sheetName: "Sheet",
    tableHasFractions: false,
    ...more,
  };
}

function merge(entries: readonly FoundEntry[], covered: readonly IsoDate[] = [SUNDAY]) {
  const { merged, leftOut } = mergeEntries(entries, covered);
  return { kept: merged.map(({ value }) => value), leftOut: leftOut.map(({ reason, row }) => `${reason} ${row}`) };
}

describe("mergeEntries", () => {
  it.each<[string, FoundEntry[], number[], string[]]>([
    [
      "counts the same row twice only once",
      [entry(order, 5, 2, { rowText: "x" }), entry(order, 5, 3, { rowText: "x" })],
      [5],
      ["repeated 3"],
    ],
    [
      "leaves out two values for one item, all of them",
      [entry(order, 5, 2), entry(order, 6, 3), entry(order, 5, 4)],
      [],
      ["conflict 2", "conflict 3", "conflict 4"],
    ],
    [
      "leaves out one order in two different rows, even with the same number",
      [entry(order, 5, 2), entry(order, 5, 3)],
      [],
      ["conflict 2", "conflict 3"],
    ],
    [
      "leaves out one order in two columns of the same row, even with the same number",
      [entry(order, 5, 2), entry(order, 5, 2)],
      [],
      ["conflict 2", "conflict 2"],
    ],
    ["accepts one price in two different rows", [entry(price, 60, 2), entry(price, 60, 3)], [60], ["repeated 3"]],
    [
      "accepts the same value in two tables",
      [entry(order, 5, 2), entry(order, 5, 9, { tableId: "b" })],
      [5],
      ["repeated 9"],
    ],
    [
      "does not mix different items",
      [entry(order, 5, 2), entry(otherOrder, 6, 3), entry(price, 60, 4)],
      [5, 6, 60],
      [],
    ],
  ])("%s", (_, entries, kept, leftOut) => {
    expect(merge(entries)).toEqual({ kept, leftOut });
  });
});

describe("a bake with two deliveries", () => {
  const covered = [SUNDAY, MONDAY];
  const on = (deliveryDate: IsoDate) => ({ deliveryDate });

  it("adds the deliveries, because the site stores one number per bake", () => {
    const entries = [entry(order, 2_000, 2, on(SUNDAY)), entry(order, 1_550, 3, on(MONDAY))];
    expect(merge(entries, covered)).toEqual({ kept: [3_550], leftOut: [] });
  });

  it("leaves everything out when the file has only one of them", () => {
    const entries = [entry(order, 1_550, 2, on(MONDAY)), entry(otherOrder, 900, 3, on(MONDAY)), entry(price, 60, 4)];
    expect(merge(entries, covered)).toEqual({ kept: [60], leftOut: ["partial-run 2", "partial-run 3"] });
  });

  it("waits for the three days when the night bakes for three", () => {
    const ofEachDay = ["2027-03-14", "2027-03-15", "2027-03-16"];
    const entries = ofEachDay.map((day, index) => entry(order, 1_000, index + 2, on(day)));
    expect(merge(entries.slice(0, 1), ofEachDay)).toEqual({ kept: [], leftOut: ["partial-run 2"] });
    expect(merge(entries.slice(0, 2), ofEachDay)).toEqual({ kept: [], leftOut: ["partial-run 2", "partial-run 3"] });
    expect(merge(entries, ofEachDay)).toEqual({ kept: [3_000], leftOut: [] });
  });

  it("does not choose between a number for the bake and one for a delivery", () => {
    const entries = [
      entry(order, 3_000, 2),
      entry(order, 2_000, 3, on(SUNDAY)),
      entry(otherOrder, 900, 4, on(SUNDAY)),
      entry(otherOrder, 900, 5, on(MONDAY)),
    ];
    const { kept, leftOut } = merge(entries, covered);
    expect(kept).toEqual([1_800]);
    expect(leftOut).toEqual(["conflict 2", "conflict 3"]);
  });
});
