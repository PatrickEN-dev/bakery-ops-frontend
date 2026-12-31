import { describe, expect, it } from "vitest";
import type { BakeNight } from "./bake-nights";
import { nightOn } from "./test-night";
import { dueOn, lightestNight, overdueUpkeep, type Upkeep } from "./upkeep";

const ovenService: Upkeep = { task: "oven-service", everyDays: 30, doneOn: ["2026-06-01", "2026-07-15"] };
const coldRoom: Upkeep = { task: "cold-room-cleaning", everyDays: 7, doneOn: [] };

describe("the care of the machines", () => {
  it("is due some days after the last time it was done", () => {
    expect(dueOn(ovenService)).toBe("2026-08-14");
    expect(dueOn(coldRoom)).toBeNull();
  });

  it("is overdue only after its day", () => {
    expect(overdueUpkeep([ovenService], "2026-08-14")).toEqual([]);
    expect(overdueUpkeep([ovenService], "2026-08-15")).toEqual([{ upkeep: ovenService, dueOn: "2026-08-14" }]);
  });

  it("is overdue while nobody wrote that it was done", () => {
    expect(overdueUpkeep([ovenService, coldRoom], "2026-08-01")).toEqual([{ upkeep: coldRoom, dueOn: null }]);
  });
});

describe("lightestNight", () => {
  const nightWith = (productionDate: string, units: number): BakeNight => ({
    ...nightOn(productionDate),
    units,
    regular: [],
    booked: [],
    deliveries: [],
    isAdjusted: false,
  });
  const wednesday = nightWith("2026-08-12", 900);
  const thursday = nightWith("2026-08-13", 400);
  const friday = nightWith("2026-08-14", 400);

  it("is the night with less bread, and the first of them when two are the same", () => {
    expect(lightestNight([wednesday, thursday, friday])).toBe(thursday);
  });

  it("is not named when there is no other night to compare with", () => {
    expect(lightestNight([wednesday])).toBeNull();
    expect(lightestNight([])).toBeNull();
  });
});
