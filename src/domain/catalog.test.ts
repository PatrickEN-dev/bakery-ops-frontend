import { describe, expect, it } from "vitest";
import { groupBySegment, type Customer } from "./catalog";

function customer(id: string, segment: Customer["segment"]): Customer {
  return { id, name: id, shortName: id, segment };
}

describe("groupBySegment", () => {
  it("keeps the order of the customers and lists each segment once", () => {
    const groups = groupBySegment([
      customer("market-1", "supermarket"),
      customer("diner", "restaurant"),
      customer("market-2", "supermarket"),
    ]);
    expect(groups.map(({ segment, customers }) => [segment, customers.map(({ id }) => id)])).toEqual([
      ["supermarket", ["market-1", "market-2"]],
      ["restaurant", ["diner"]],
    ]);
  });
});
