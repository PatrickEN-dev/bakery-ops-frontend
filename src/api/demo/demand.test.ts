import { describe, expect, it } from "vitest";
import { recordsOfCustomer, soldUnits } from "@/domain/history";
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
    for (const { producedUnits } of buildDeliveryRecords("2026-12-25", catalog))
      expect(producedUnits).toBeGreaterThan(0);
  });
});
