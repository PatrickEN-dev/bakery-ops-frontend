import { describe, expect, it } from "vitest";
import { isBread } from "@/domain/catalog";
import { PAST_SPECIAL_ORDERS, recordsOfCustomer, soldUnits } from "@/domain/history";
import { buildCatalog } from "./catalog-data";
import { buildDeliveryRecords } from "./demand";

const catalog = buildCatalog("en");
const soldOn = (date: string) => buildDeliveryRecords(date, catalog).reduce((total, day) => total + soldUnits(day), 0);
const soldTo = (customerId: string, date: string) =>
  recordsOfCustomer(buildDeliveryRecords(date, catalog), customerId).reduce((total, day) => total + soldUnits(day), 0);

describe("the fictional sales of a holiday", () => {
  it("are close to the Sunday of the same week, whatever the weekday", () => {
    expect(soldOn("2026-09-07") / soldOn("2026-09-13")).toBeCloseTo(1, 1);
    expect(soldOn("2026-11-20") / soldOn("2026-11-22")).toBeCloseTo(1, 1);
  });

  it.each(["2026-12-25", "2027-01-01"])("leave the supermarkets out on %s, but not the hospital", (date) => {
    expect(soldTo("arco", date)).toBe(0);
    expect(soldTo("lua", date)).toBe(0);
    expect(soldTo("campo", date)).toBeGreaterThan(0);
    expect(soldOn(date)).toBeLessThan(soldOn("2026-12-18") / 2);
  });

  it("have every bread on every day, so no chart loses one", () => {
    const breads = catalog.products.filter(isBread).map(({ id }) => id);
    expect(buildDeliveryRecords("2026-12-25", catalog).map(({ productId }) => productId)).toEqual(breads);
  });
});

describe("the fictional special orders of the past", () => {
  const specialOrdersOn = (date: string) =>
    buildDeliveryRecords(date, catalog).flatMap(({ productId, sales }) =>
      sales
        .filter(({ customerId }) => customerId === PAST_SPECIAL_ORDERS)
        .map(({ dispatchedUnits, soldUnits }) => ({ productId, dispatchedUnits, soldUnits })),
    );

  it("are pizzas on Wednesdays, savory snacks and sweets on Saturdays, and all of it is sold", () => {
    expect(specialOrdersOn("2026-08-05")).toEqual([
      { productId: "mozzarella-pizza", dispatchedUnits: 45, soldUnits: 45 },
    ]);
    expect(specialOrdersOn("2026-08-08")).toEqual([
      { productId: "chicken-coxinha", dispatchedUnits: 600, soldUnits: 600 },
      { productId: "brigadeiro", dispatchedUnits: 300, soldUnits: 300 },
    ]);
  });

  it("do not happen on the other days, nor on the days when the city closes", () => {
    const otherDays = ["2026-08-03", "2026-08-04", "2026-08-06", "2026-08-07", "2026-08-09"];
    const closedSaturdays = ["2027-12-25", "2028-01-01"];
    expect([...otherDays, ...closedSaturdays].flatMap(specialOrdersOn)).toEqual([]);
  });
});
