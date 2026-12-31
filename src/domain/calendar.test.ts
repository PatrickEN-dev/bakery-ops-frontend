import { describe, expect, it } from "vitest";
import {
  addDays,
  arrivalDate,
  bakeryDateOf,
  coveredDeliveries,
  firstProductionDateFrom,
  isHoliday,
  isPayday,
  isRealDate,
  lastOrderDate,
  minutesAfterMidnightOf,
  previousProductionDate,
} from "./calendar";

describe("bakeryDateOf", () => {
  it("uses the clock of the bakery, wherever the browser is", () => {
    expect(bakeryDateOf(new Date("2026-08-13T02:59:00Z"))).toBe("2026-08-12");
    expect(bakeryDateOf(new Date("2026-08-13T03:00:00Z"))).toBe("2026-08-13");
  });
});

describe("minutesAfterMidnightOf", () => {
  it("counts from the midnight of the bakery, also after the night turns", () => {
    expect(minutesAfterMidnightOf("2026-08-12", new Date("2026-08-12T15:30:00Z"))).toBe(12 * 60 + 30);
    expect(minutesAfterMidnightOf("2026-08-12", new Date("2026-08-13T04:05:00Z"))).toBe(25 * 60 + 5);
  });
});

describe("coveredDeliveries", () => {
  it.each([
    ["an ordinary weekday", "2026-08-12", ["2026-08-13"]],
    ["a Saturday, because nothing is baked on Sunday", "2026-08-15", ["2026-08-16", "2026-08-17"]],
    ["the last day of the year", "2026-12-31", ["2027-01-01", "2027-01-02"]],
    ["the eve of a Christmas on Saturday", "2027-12-24", ["2027-12-25", "2027-12-26", "2027-12-27"]],
  ])("covers every delivery until the next bake after %s", (_, productionDate, deliveries) => {
    expect(coveredDeliveries(productionDate)).toEqual(deliveries);
  });

  it("assigns every delivery of a year to exactly one bake", () => {
    let productionDate = firstProductionDateFrom("2026-01-01");
    while (productionDate < "2027-01-01") {
      const deliveries = coveredDeliveries(productionDate);
      expect(deliveries.map((date) => previousProductionDate(date))).toEqual(deliveries.map(() => productionDate));
      productionDate = deliveries.at(-1) ?? "";
    }
  });
});

describe("firstProductionDateFrom", () => {
  it.each([
    ["2026-08-12", "2026-08-12"],
    ["2026-08-16", "2026-08-17"],
    ["2026-12-25", "2026-12-26"],
  ])("from %s is %s", (date, expected) => {
    expect(firstProductionDateFrom(date)).toBe(expected);
  });
});

describe("the days that a supplier takes", () => {
  it.each([
    ["on ordinary days", "2026-08-12", 2, "2026-08-14"],
    ["across a Sunday", "2026-08-14", 2, "2026-08-17"],
    ["across Christmas, which is before a Saturday", "2026-12-24", 1, "2026-12-26"],
    ["across the first day of the year", "2026-12-31", 2, "2027-01-04"],
    ["without waiting", "2026-08-12", 0, "2026-08-12"],
  ])("are counted %s, in both directions", (_, placedOn, leadDays, arrivesOn) => {
    expect(arrivalDate(placedOn, leadDays)).toBe(arrivesOn);
    expect(lastOrderDate(arrivesOn, leadDays)).toBe(placedOn);
  });

  it("never let a purchase of the last day arrive after the day it is needed", () => {
    for (let index = 0; index < 366; index++) {
      const neededOn = firstProductionDateFrom(addDays("2026-06-01", index));
      for (const leadDays of [1, 2, 3]) expect(arrivalDate(lastOrderDate(neededOn, leadDays), leadDays)).toBe(neededOn);
    }
  });

  it("follow the days of the supplier when the bakery needs something on a Sunday", () => {
    const sunday = "2026-08-16";
    expect([0, 1, 2].map((leadDays) => lastOrderDate(sunday, leadDays))).toEqual([
      "2026-08-15",
      "2026-08-14",
      "2026-08-13",
    ]);
    expect([0, 1].map((leadDays) => arrivalDate(sunday, leadDays))).toEqual(["2026-08-17", "2026-08-18"]);
  });
});

describe("isRealDate", () => {
  it.each(["2026-08-12", "2028-02-29"])("accepts %s", (date) => {
    expect(isRealDate(date)).toBe(true);
  });

  it.each(["", "tomorrow", "2026-08-32", "2026-09-31", "2026-02-29", "2026-08-1x", "2026-8-1"])(
    "refuses %j",
    (text) => {
      expect(isRealDate(text)).toBe(false);
    },
  );
});

describe("isPayday", () => {
  it.each([
    ["2026-08-06", true],
    ["2026-08-05", false],
    ["2026-09-05", true],
    ["2026-09-06", false],
    ["2026-09-07", false],
  ])("counts Saturdays and skips Sundays and holidays: %s is %s", (date, expected) => {
    expect(isPayday(date)).toBe(expected);
  });
});

describe("isHoliday", () => {
  it.each([
    ["Carnival Monday", "2027-02-08"],
    ["Carnival Tuesday", "2027-02-09"],
    ["Good Friday", "2027-03-26"],
    ["Corpus Christi", "2027-05-27"],
    ["Good Friday after an early Easter", "2008-03-21"],
    ["Good Friday after a late Easter", "2038-04-23"],
    ["Good Friday of a year with the shorter moon", "1981-04-17"],
    ["Independence Day", "2027-09-07"],
  ])("knows %s, %s", (_, date) => {
    expect(isHoliday(date)).toBe(true);
  });

  it.each(["2027-02-10", "2027-03-28", "2026-03-26", "2026-08-12"])("treats %s as an ordinary day", (date) => {
    expect(isHoliday(date)).toBe(false);
  });
});
