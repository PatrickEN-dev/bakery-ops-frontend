import { describe, expect, it } from "vitest";
import { clockOfDeparture, departureOf, leavingAt } from "./departure";

const departure = { routeId: "route-1", deliveryDate: "2026-08-13", driver: "", at: "2026-08-13T08:12:00.000Z" };

describe("the departure of a route", () => {
  it("reads the hour on the clock of the bakery", () => {
    expect(clockOfDeparture(departure)).toBe("05:12");
  });

  it("belongs to one delivery day of its route", () => {
    expect(departureOf([departure], "route-1", "2026-08-13")).toEqual(departure);
    expect(departureOf([departure], "route-1", "2026-08-14")).toBeNull();
    expect(departureOf([departure], "route-2", "2026-08-13")).toBeNull();
  });

  it("moves to the hour that was typed, in the same night", () => {
    expect(leavingAt(departure, "04:35")).toEqual({ ...departure, at: "2026-08-13T07:35:00.000Z" });
    expect(leavingAt(departure, "23:50").at).toBe("2026-08-13T02:50:00.000Z");
  });

  it("keeps the hour while nothing was typed", () => {
    expect(leavingAt(departure, "")).toEqual(departure);
  });
});
