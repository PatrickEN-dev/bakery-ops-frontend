import { describe, expect, it } from "vitest";
import { addDays, USUAL_WORK_DAYS } from "./calendar";
import { PAST_SPECIAL_ORDERS, type DeliveryRecord } from "./history";
import { averageUnits, lastSalesOnSameWeekday, noteOf, planDeliveriesAfterRun, planOfNight } from "./planning";
import type { SpecialOrder } from "./special-order";
import { nightOn } from "./test-night";

const product = {
  id: "roll",
  name: "Roll",
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};

function sold(deliveryDate: string, soldUnits: number): DeliveryRecord {
  return {
    deliveryDate,
    productId: "roll",
    producedUnits: soldUnits + 20,
    unitCostCents: 15,
    salePriceCents: 50,
    sales: [{ customerId: "a", dispatchedUnits: soldUnits + 10, soldUnits }],
  };
}

const wednesdays = ["2026-08-05", "2026-07-29", "2026-07-22", "2026-07-15", "2026-07-08"];

describe("lastSalesOnSameWeekday", () => {
  it("takes the four most recent same weekdays", () => {
    const history = wednesdays.map((date, index) => sold(date, 100 * (index + 1)));
    const sales = lastSalesOnSameWeekday(history, "roll", "2026-08-12", USUAL_WORK_DAYS);
    expect(sales).toEqual([100, 200, 300, 400]);
    expect(averageUnits(sales)).toBe(250);
  });

  it("replaces a holiday with the week before it", () => {
    const mondays = ["2026-09-07", "2026-08-31", "2026-08-24", "2026-08-17", "2026-08-10"];
    const history = mondays.map((date, index) => sold(date, 100 * (index + 1)));
    expect(lastSalesOnSameWeekday(history, "roll", "2026-09-14", USUAL_WORK_DAYS)).toEqual([200, 300, 400, 500]);
  });

  it("averages zero when there is no history", () => {
    expect(averageUnits(lastSalesOnSameWeekday([], "roll", "2026-08-12", USUAL_WORK_DAYS))).toBe(0);
  });
});

describe("planDeliveriesAfterRun", () => {
  const history = Array.from({ length: 49 }, (_, index) => sold(addDays("2026-08-14", -index), 100));

  it.each([
    ["a weekday", "2026-08-12", 6, "2026-08-14"],
    ["a Saturday, whose run covers two deliveries", "2026-08-15", 5, "2026-08-18"],
    ["a Christmas eve before a weekend, whose run covers three", "2027-12-24", 4, "2027-12-28"],
  ])("plans the rest of the seven delivery days after %s", (_, productionDate, count, firstDate) => {
    const plan = planDeliveriesAfterRun({
      run: nightOn(productionDate),
      workDays: USUAL_WORK_DAYS,
      products: [product],
      history,
      adjustments: [],
      specialOrders: [],
    });
    expect(plan).toHaveLength(count);
    expect(plan[0]?.deliveryDate).toBe(firstDate);
    expect(plan.at(-1)?.deliveryDate).toBe(addDays(productionDate, 7));
  });

  it("keeps the suggestion next to a number typed by a person", () => {
    const [firstDelivery] = planDeliveriesAfterRun({
      run: nightOn("2026-08-12"),
      workDays: USUAL_WORK_DAYS,
      products: [product],
      history,
      adjustments: [{ deliveryDate: "2026-08-14", productId: "roll", units: 0 }],
      specialOrders: [],
    });
    expect(firstDelivery?.quantities[0]).toMatchObject({ units: 0, suggestedUnits: 100, isAdjusted: true });
  });

  it("does not expect a special order to come back every week", () => {
    const special = { customerId: PAST_SPECIAL_ORDERS, dispatchedUnits: 700, soldUnits: 700 };
    const withSpecialOrders = history.map((record) => ({ ...record, sales: [...record.sales, special] }));
    const run = nightOn("2026-08-12");
    const input = { run, workDays: USUAL_WORK_DAYS, products: [product], adjustments: [], specialOrders: [] };
    expect(planDeliveriesAfterRun({ ...input, history: withSpecialOrders })).toEqual(
      planDeliveriesAfterRun({ ...input, history }),
    );
  });

  it("plans only bread", () => {
    const pizza = { ...product, id: "margherita", kind: "pizza" as const };
    const [firstDelivery] = planDeliveriesAfterRun({
      run: nightOn("2026-08-12"),
      workDays: USUAL_WORK_DAYS,
      products: [product, pizza],
      history,
      adjustments: [],
      specialOrders: [],
    });
    expect(firstDelivery?.quantities.map(({ productId }) => productId)).toEqual(["roll"]);
  });
});

describe("an order in the place of the usual one", () => {
  const soldToTwo = (deliveryDate: string): DeliveryRecord => ({
    ...sold(deliveryDate, 100),
    sales: [
      { customerId: "a", dispatchedUnits: 100, soldUnits: 100 },
      { customerId: "b", dispatchedUnits: 30, soldUnits: 30 },
    ],
  });
  const ahead = (isReplaced: boolean): SpecialOrder => ({
    id: "ahead",
    customerName: "A",
    deliveryDate: "2026-08-15",
    items: [{ productId: "roll", units: 500 }],
    usualOrder: { customerId: "a", isReplaced },
  });
  const suggestedUnits = (specialOrders: SpecialOrder[]) =>
    planDeliveriesAfterRun({
      run: nightOn("2026-08-12"),
      workDays: USUAL_WORK_DAYS,
      products: [product],
      history: Array.from({ length: 49 }, (_, index) => soldToTwo(addDays("2026-08-14", -index))),
      adjustments: [],
      specialOrders,
    }).map(({ quantities }) => quantities[0]?.suggestedUnits);

  it("leaves that customer out of the average of that day only", () => {
    expect(suggestedUnits([ahead(true)]).slice(0, 3)).toEqual([130, 30, 130]);
    expect(suggestedUnits([ahead(false)]).slice(0, 3)).toEqual([130, 130, 130]);
  });
});

describe("planOfNight", () => {
  const input = {
    run: nightOn("2026-08-15"),
    workDays: USUAL_WORK_DAYS,
    products: [product],
    history: Array.from({ length: 49 }, (_, index) => sold(addDays("2026-08-14", -index), 100)),
    specialOrders: [],
  };

  it("adds nothing by hand to a night that follows the average", () => {
    const plan = planOfNight({ ...input, adjustments: [] });
    expect(plan.quantities.map(({ units }) => units)).toEqual([100, 100]);
    expect(plan.isByHand).toBe(false);
  });

  it("counts the special orders that were already waiting for that night", () => {
    const items = [{ productId: "roll", units: 60 }];
    const party = { id: "party", customerName: "Party", items };
    const specialOrders = [
      { ...party, deliveryDate: "2026-08-17" },
      { ...party, id: "later", deliveryDate: "2026-08-18" },
    ];
    const plan = planOfNight({ ...input, adjustments: [], specialOrders });
    expect(plan.quantities.map(({ units }) => units)).toEqual([100, 100, 60]);
  });

  it("remembers that somebody typed one of its deliveries", () => {
    const plan = planOfNight({
      ...input,
      adjustments: [{ deliveryDate: "2026-08-17", productId: "roll", units: 240 }],
    });
    expect(plan.quantities.map(({ units }) => units)).toEqual([100, 240]);
    expect(plan.isByHand).toBe(true);
  });
});

it("finds the note of a night, and nothing for the others", () => {
  const notes = [{ night: "2026-08-14", text: "Town fair" }];
  expect(noteOf(notes, "2026-08-14")).toBe("Town fair");
  expect(noteOf(notes, "2026-08-15")).toBe("");
});
