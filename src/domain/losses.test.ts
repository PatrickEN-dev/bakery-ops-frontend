import { describe, expect, it } from "vitest";
import type { DeliveryRecord } from "./history";
import {
  averageDailyLossCents,
  haveEvenLosses,
  lossChange,
  lossesByCustomer,
  lossesByDay,
  lossesByProduct,
  periodPath,
  periodUnits,
  summarizeLosses,
  worstLossDay,
  type DailyLoss,
} from "./losses";

const records: DeliveryRecord[] = [
  {
    deliveryDate: "2026-08-12",
    productId: "roll",
    producedUnits: 1_000,
    unitCostCents: 10,
    salePriceCents: 50,
    sales: [
      { customerId: "a", dispatchedUnits: 700, soldUnits: 690 },
      { customerId: "b", dispatchedUnits: 280, soldUnits: 250 },
    ],
  },
  {
    deliveryDate: "2026-08-11",
    productId: "roll",
    producedUnits: 100,
    unitCostCents: 20,
    salePriceCents: 50,
    sales: [{ customerId: "a", dispatchedUnits: 90, soldUnits: 90 }],
  },
];

describe("losses", () => {
  it("separates production loss from sales loss and values each day at its own cost", () => {
    expect(summarizeLosses(records)).toEqual({
      productionLossCents: 400,
      salesLossRate: 40 / 1_070,
      salesLossCents: 400,
      totalLossCents: 800,
    });
  });

  it("adds up to the cent the values it shows side by side", () => {
    const fractional = records.map((record) => ({ ...record, unitCostCents: 10.013 }));
    const { productionLossCents, salesLossCents, totalLossCents } = summarizeLosses(fractional);
    expect(Number.isInteger(productionLossCents) && Number.isInteger(salesLossCents)).toBe(true);
    expect(totalLossCents).toBe(productionLossCents + salesLossCents);
  });

  it("lists the products from the most lost to the least", () => {
    const bun = records.map((record) => ({ ...record, productId: "bun", unitCostCents: 1 }));
    const losses = lossesByProduct([...bun, ...records]);
    expect(losses.map(({ productId, totalLossCents }) => [productId, totalLossCents])).toEqual([
      ["roll", 800],
      ["bun", 70],
    ]);
  });

  it("charges each customer only for what it received and did not sell, from the most money to the least", () => {
    expect(lossesByCustomer(records, [{ id: "nobody" }, { id: "a" }, { id: "b" }])).toEqual([
      { customerId: "b", salesLossRate: 30 / 280, salesLossCents: 300 },
      { customerId: "a", salesLossRate: 10 / 790, salesLossCents: 100 },
      { customerId: "nobody", salesLossRate: 0, salesLossCents: 0 },
    ]);
  });

  it("puts the customer that loses more money first, even when it loses a smaller part of what it receives", () => {
    const [record] = records;
    const sales = [
      { customerId: "small", dispatchedUnits: 100, soldUnits: 90 },
      { customerId: "large", dispatchedUnits: 1_000, soldUnits: 960 },
    ];
    const losses = lossesByCustomer(record ? [{ ...record, sales }] : [], [{ id: "small" }, { id: "large" }]);
    expect(losses.map(({ customerId }) => customerId)).toEqual(["large", "small"]);
  });

  it("orders days from the oldest to the newest", () => {
    expect(lossesByDay(records)).toMatchObject([
      { deliveryDate: "2026-08-11", productionLossCents: 200, salesLossCents: 0, totalLossCents: 200 },
      { deliveryDate: "2026-08-12", productionLossCents: 200, salesLossCents: 400, totalLossCents: 600 },
    ]);
  });

  it("finds the day that cost the most", () => {
    expect(worstLossDay(lossesByDay(records))?.deliveryDate).toBe("2026-08-12");
    expect(worstLossDay([])).toBeNull();
    expect(worstLossDay(daysOf(0, 0))).toBeNull();
  });

  it("averages the losses over the days", () => {
    expect(averageDailyLossCents(daysOf(100, 200, 600))).toBe(300);
    expect(averageDailyLossCents([])).toBe(0);
  });

  it("calls the days even only while the worst costs at most a quarter more than the best", () => {
    expect(haveEvenLosses(daysOf(100, 110, 125))).toBe(true);
    expect(haveEvenLosses(daysOf(100, 110, 126))).toBe(false);
    expect(haveEvenLosses(daysOf(8_000, 9_700, 12_700))).toBe(false);
  });
});

describe("the path of a period", () => {
  it("goes from what was produced to what was sold, at the cost of each day", () => {
    expect(periodPath(records)).toEqual({
      producedCents: 12_000,
      leftInTheBakeryCents: 400,
      deliveredCents: 11_600,
      leftWithCustomersCents: 400,
      soldCents: 11_200,
      soldRate: 112 / 120,
    });
  });

  it("adds up in whole reais", () => {
    const fractional = records.map((record) => ({ ...record, unitCostCents: 13.37 }));
    expect(periodPath(fractional)).toMatchObject({
      producedCents: 14_700,
      leftInTheBakeryCents: 400,
      deliveredCents: 14_300,
      leftWithCustomersCents: 500,
      soldCents: 13_800,
    });
  });

  it("also counts the units, and says which part of what was made stayed or was lost", () => {
    expect(periodUnits(records)).toEqual({
      producedUnits: 1_100,
      leftInTheBakeryUnits: 30,
      leftInTheBakeryRate: 30 / 1_100,
      deliveredUnits: 1_070,
      leftWithCustomersUnits: 40,
      soldUnits: 1_030,
      lostRate: 70 / 1_100,
    });
    expect(lossesByProduct(records)).toMatchObject([{ productId: "roll", producedUnits: 1_100, soldUnits: 1_030 }]);
  });

  it("sells nothing when nothing was produced", () => {
    expect(periodPath([])).toMatchObject({ producedCents: 0, soldCents: 0, soldRate: 0 });
  });
});

describe("the change of the losses between two periods", () => {
  it("names the day without which the losses would not have risen", () => {
    expect(lossChange(daysOf(100, 100, 100, 300), daysOf(100, 100, 100, 100))).toEqual({
      trend: { direction: "up", rate: 0.5 },
      decisiveDate: "2026-08-04",
    });
  });

  it("names the day of the earlier period that makes the losses look smaller now", () => {
    expect(lossChange(daysOf(110, 110, 110, 110), daysOf(100, 400, 100, 100))).toMatchObject({
      trend: { direction: "down" },
      decisiveDate: "2026-08-02",
    });
  });

  it("names no day when most of the change remains without it", () => {
    expect(lossChange(daysOf(200, 200, 200, 400), daysOf(100, 100, 100, 100))?.decisiveDate).toBeNull();
  });

  it("names no day when the worst one costs less than twice an ordinary day", () => {
    expect(lossChange(daysOf(100, 100, 100, 190), daysOf(100, 100, 100, 100))?.decisiveDate).toBeNull();
  });

  it("names no day when the losses hardly changed, and compares with nothing when there is no past", () => {
    expect(lossChange(daysOf(100, 300), daysOf(100, 300))).toEqual({
      trend: { direction: "level", rate: 0 },
      decisiveDate: null,
    });
    expect(lossChange(daysOf(100), [])).toBeNull();
  });
});

function daysOf(...losses: number[]): DailyLoss[] {
  return losses.map((totalLossCents, index) => ({
    deliveryDate: `2026-08-0${index + 1}`,
    productionLossCents: totalLossCents,
    salesLossRate: 0,
    salesLossCents: 0,
    totalLossCents,
  }));
}
