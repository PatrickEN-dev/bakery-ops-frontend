import { describe, expect, it } from "vitest";
import type { ReportedDelivery } from "./history";
import { isSameAnswer, leftoversByCustomer, returnedWithDefect, summarizeLeftovers } from "./leftovers";

const WEDNESDAY = "2026-08-12";

type Sale = ReportedDelivery["sales"][number];

const delivered = (productId: string, sales: Sale[], deliveryDate = WEDNESDAY): ReportedDelivery => ({
  deliveryDate,
  productId,
  producedUnits: 500,
  unitCostCents: 15,
  salePriceCents: 58,
  sales,
});
const sale = (customerId: string, soldUnits: number | null, defectiveUnits?: number): Sale => ({
  customerId,
  dispatchedUnits: 100,
  soldUnits,
  defectiveUnits,
});

describe("what the customers returned", () => {
  const history = [
    delivered("roll", [sale("market", 80, 5), sale("school", 90), sale("moon", null)]),
    delivered("bun", [sale("market", 97, 0), sale("moon", 60, 40)]),
    delivered("roll", [sale("school", 70, 30)], "2026-08-11"),
  ];

  it("counts the bread with a defect as a part of what was left", () => {
    const [market] = leftoversByCustomer(history, WEDNESDAY);
    expect(market).toEqual({
      customerId: "market",
      received: [
        { productId: "roll", units: 100 },
        { productId: "bun", units: 100 },
      ],
      items: [
        { productId: "roll", units: 20, defectiveUnits: 5 },
        { productId: "bun", units: 3, defectiveUnits: 0 },
      ],
    });
  });

  it("names only who returned bread with a defect on that day, and how much of each", () => {
    expect(returnedWithDefect(history, WEDNESDAY)).toEqual([
      { customerId: "market", items: [{ productId: "roll", units: 5 }] },
    ]);
    expect(returnedWithDefect(history, "2026-08-13")).toEqual([]);
  });

  it("leaves out a customer until it has answered about every bread", () => {
    expect(summarizeLeftovers(leftoversByCustomer(history, WEDNESDAY))).toMatchObject({
      leftUnits: 33,
      receivedUnits: 300,
      answeredCount: 2,
      missingCount: 1,
    });
  });
});

describe("an answer that somebody else changed", () => {
  const roll = { productId: "roll", units: 20 };
  const bun = { productId: "bun", units: 0 };

  it("is the same in any order, and without a defect is the same as 0 with a defect", () => {
    expect(isSameAnswer([roll, bun], [bun, { ...roll, defectiveUnits: 0 }])).toBe(true);
    expect(isSameAnswer(null, null)).toBe(true);
  });

  it.each([
    ["the units", [{ ...roll, units: 21 }, bun]],
    ["the units with a defect", [{ ...roll, defectiveUnits: 5 }, bun]],
    ["the bread", [{ ...roll, productId: "loaf" }, bun]],
    ["one bread less", [roll]],
    ["no answer", null],
  ])("is another one when the difference is %s", (_, other) => {
    expect(isSameAnswer([roll, bun], other)).toBe(false);
    expect(isSameAnswer(other, [roll, bun])).toBe(false);
  });

  it("does not take nothing left as no answer", () => {
    expect(isSameAnswer([], null)).toBe(false);
    expect(isSameAnswer(null, [])).toBe(false);
  });
});
