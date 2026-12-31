import { describe, expect, it } from "vitest";
import { clockOfDeparture, deliveriesUnderWay, departureOf, leavingAt, routesNotSeenLeaving } from "./departure";

const departure = { routeId: "route-1", deliveryDate: "2026-08-13", driver: "", at: "2026-08-13T08:12:00.000Z" };

describe("the deliveries under way", () => {
  const underWayAt = (moment: string) =>
    deliveriesUnderWay(["2026-08-16", "2026-08-17", "2026-08-18"], new Date(`${moment}:00-03:00`));

  it("start with the first one, and each later one joins at noon of the day before", () => {
    expect(underWayAt("2026-08-15T09:00")).toEqual(["2026-08-16"]);
    expect(underWayAt("2026-08-16T11:59")).toEqual(["2026-08-16"]);
    expect(underWayAt("2026-08-16T12:00")).toEqual(["2026-08-16", "2026-08-17"]);
    expect(underWayAt("2026-08-18T04:30")).toEqual(["2026-08-16", "2026-08-17", "2026-08-18"]);
  });
});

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

  it("belongs to the night before its delivery, also when the button was pressed on another day", () => {
    const monday = { ...departure, deliveryDate: "2026-08-17", at: "2026-08-15T15:00:00.000Z" };
    expect(leavingAt(monday, "09:00").at).toBe("2026-08-17T12:00:00.000Z");
    expect(leavingAt({ ...departure, at: "2026-08-12T13:00:00.000Z" }, "09:00").at).toBe("2026-08-13T12:00:00.000Z");
  });

  it("keeps the hour while nothing else was typed", () => {
    expect(leavingAt(departure, "")).toEqual(departure);
    expect(leavingAt(departure, "05:12")).toEqual(departure);
  });
});

describe("routesNotSeenLeaving", () => {
  const early = { id: "route-1", leavesAt: 1_710, customerIds: ["market"] };
  const late = { id: "route-2", leavesAt: 1_800, customerIds: ["school"] };
  const missingAt = (moment: string, deliveryDate = "2026-08-13", departures = [departure]) =>
    routesNotSeenLeaving([early, late], departures, deliveryDate, new Date(`${moment}:00-03:00`)).map(({ id }) => id);

  it("asks about a route only when it is more than 15 minutes past its hour", () => {
    expect(missingAt("2026-08-13T04:45", "2026-08-13", [])).toEqual([]);
    expect(missingAt("2026-08-13T04:46", "2026-08-13", [])).toEqual(["route-1"]);
    expect(missingAt("2026-08-13T06:16", "2026-08-13", [])).toEqual(["route-1", "route-2"]);
  });

  it("asks nothing about a route that was written down for that delivery", () => {
    expect(missingAt("2026-08-13T06:16")).toEqual(["route-2"]);
    expect(missingAt("2026-08-14T06:16", "2026-08-14")).toEqual(["route-1", "route-2"]);
  });

  it("waits for the morning of a later delivery", () => {
    expect(missingAt("2026-08-16T23:00", "2026-08-17")).toEqual([]);
    expect(missingAt("2026-08-17T04:46", "2026-08-17")).toEqual(["route-1"]);
  });
});
