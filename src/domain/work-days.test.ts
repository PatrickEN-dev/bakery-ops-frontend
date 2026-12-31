import { describe, expect, it } from "vitest";
import {
  addDays,
  coveredDeliveries,
  firstProductionDateFrom,
  isHoliday,
  previousProductionDate,
  USUAL_WORK_DAYS,
  type WorkDays,
} from "./calendar";
import { averageUnits, lastSalesOnSameWeekday, planDeliveriesAfterRun, plannedDeliveryDates } from "./planning";
import { nightOf } from "./special-order";
import { nightOn } from "./test-night";
import { canBeUsed, dateProblem, weekProblem } from "./work-days";

const WEDNESDAY = "2026-08-12";
const THURSDAY = "2026-08-13";
const SATURDAY = "2026-08-15";

const everyNight: WorkDays = { restWeekdays: [], otherDates: [] };
const closedOnMondays: WorkDays = { restWeekdays: [0, 1], otherDates: [] };
const onlyWednesdays: WorkDays = { restWeekdays: [0, 1, 2, 4, 5, 6], otherDates: [] };
const closedOnFriday: WorkDays = { ...USUAL_WORK_DAYS, otherDates: [{ date: "2026-08-14", isClosed: true }] };
const localHoliday: WorkDays = { ...USUAL_WORK_DAYS, otherDates: [{ date: "2026-08-20", isClosed: false }] };

describe("the nights of a bakery that chose its days", () => {
  it.each([
    ["bakes on Sunday for Monday only", everyNight, "2026-08-16", ["2026-08-17"]],
    ["bakes on Saturday for Sunday only", everyNight, SATURDAY, ["2026-08-16"]],
    ["bakes on Saturday for three days", closedOnMondays, SATURDAY, ["2026-08-16", "2026-08-17", "2026-08-18"]],
    ["bakes the day before a closed date for two days", closedOnFriday, THURSDAY, ["2026-08-14", "2026-08-15"]],
    ["bakes on a local holiday as on any other day", localHoliday, "2026-08-20", ["2026-08-21"]],
    ["never bakes on Christmas", everyNight, "2026-12-24", ["2026-12-25", "2026-12-26"]],
  ])("%s", (_, workDays, productionDate, deliveries) => {
    expect(coveredDeliveries(productionDate, workDays)).toEqual(deliveries);
    expect(deliveries.map((date) => previousProductionDate(date, workDays))).toEqual(
      deliveries.map(() => productionDate),
    );
  });

  it("start on the first day that is not a rest", () => {
    expect(firstProductionDateFrom("2026-08-16", everyNight)).toBe("2026-08-16");
    expect(firstProductionDateFrom("2026-08-16", closedOnMondays)).toBe("2026-08-18");
    expect(firstProductionDateFrom("2026-08-14", closedOnFriday)).toBe(SATURDAY);
  });
});

describe("a holiday of the city", () => {
  it("is a holiday only where it was written, and a closed date is not one", () => {
    expect(isHoliday("2026-08-20", localHoliday)).toBe(true);
    expect(isHoliday("2026-08-20", USUAL_WORK_DAYS)).toBe(false);
    expect(isHoliday("2026-08-14", closedOnFriday)).toBe(false);
  });

  it("stays out of the average of the next weeks", () => {
    const history = ["2026-08-20", "2026-08-13", "2026-08-06"].map((deliveryDate, index) => ({
      deliveryDate,
      productId: "roll",
      producedUnits: 1_000,
      unitCostCents: 15,
      salePriceCents: 58,
      sales: [{ customerId: "a", dispatchedUnits: 1_000, soldUnits: index === 0 ? 900 : 100 }],
    }));
    const averageWith = (workDays: WorkDays) =>
      averageUnits(lastSalesOnSameWeekday(history, "roll", "2026-08-27", workDays));
    expect(averageWith(localHoliday)).toBe(100);
    expect(averageWith(USUAL_WORK_DAYS)).toBe(367);
  });
});

describe("the plan after the open night", () => {
  const planned = (productionDate: string, workDays: WorkDays) =>
    planDeliveriesAfterRun({
      run: nightOn(productionDate),
      workDays,
      products: [],
      history: [],
      adjustments: [],
      specialOrders: [],
    }).map((delivery) => [delivery.productionDate, delivery.deliveryDate]);

  it("starts after what the open night already covers", () => {
    expect(planned(SATURDAY, everyNight)[0]).toEqual(["2026-08-17", "2026-08-18"]);
    expect(planned(SATURDAY, everyNight).at(-1)).toEqual(["2026-08-21", "2026-08-22"]);
  });

  it("ends with a whole night, never with a part of its deliveries", () => {
    const closedInAWeek = { ...USUAL_WORK_DAYS, otherDates: [{ date: "2026-08-19", isClosed: true }] };
    expect(planned(WEDNESDAY, closedInAWeek).slice(-2)).toEqual([
      ["2026-08-18", "2026-08-19"],
      ["2026-08-18", "2026-08-20"],
    ]);
  });

  it("shows the next night of a bakery that works once a week", () => {
    const run = { productionDate: WEDNESDAY, deliveryDates: coveredDeliveries(WEDNESDAY, onlyWednesdays) };
    expect(plannedDeliveryDates(run, onlyWednesdays)).toEqual(
      Array.from({ length: 7 }, (_, index) => addDays("2026-08-20", index)),
    );
  });

  it("gives each order to the night that delivers it, and to the open night what it already covers", () => {
    const run = nightOn(SATURDAY);
    expect(nightOf({ deliveryDate: "2026-08-17" }, { run, workDays: everyNight })).toBe(SATURDAY);
    expect(nightOf({ deliveryDate: "2026-08-24" }, { run, workDays: everyNight })).toBe("2026-08-23");
    expect(nightOf({ deliveryDate: "2026-08-24" }, { run, workDays: USUAL_WORK_DAYS })).toBe("2026-08-22");
  });
});

describe("what cannot be saved", () => {
  it("is a week without a night, or without the night that comes next", () => {
    expect(weekProblem({ restWeekdays: [0, 1, 2, 3, 4, 5, 6], otherDates: [] }, THURSDAY)).toBe("no-night");
    expect(weekProblem({ restWeekdays: [4], otherDates: [] }, THURSDAY)).toBe("next-night");
    expect(weekProblem(closedOnMondays, THURSDAY)).toBeNull();
  });

  it("is a date that is empty, repeated or the next night", () => {
    const dates = ["", "2026-08-20", "2026-08-20", THURSDAY];
    const workDays = { restWeekdays: [0], otherDates: dates.map((date) => ({ date, isClosed: true })) };
    const problems = dates.map((_, index) => dateProblem(workDays, index, THURSDAY));
    expect(problems).toEqual(["no-date", null, "repeated-date", "next-night"]);
    expect(canBeUsed(workDays, THURSDAY)).toBe(false);
    expect(canBeUsed({ ...USUAL_WORK_DAYS, otherDates: [{ date: THURSDAY, isClosed: false }] }, THURSDAY)).toBe(true);
  });
});
