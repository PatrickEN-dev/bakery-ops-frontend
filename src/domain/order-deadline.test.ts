import { describe, expect, it } from "vitest";
import { asksAboutLateOrders, haveOrdersClosed, type OrderDeadline } from "./order-deadline";

const WEDNESDAY = "2026-08-12";
const untilOne: OrderDeadline = { closesAt: 13 * 60, lateOrdersAcceptedOn: null };
const at = (time: string) => new Date(`${time}-03:00`);

describe("haveOrdersClosed", () => {
  it.each([
    ["on the day before", "2026-08-11T23:59:00", false],
    ["one minute before the hour", "2026-08-12T12:59:00", false],
    ["on the hour", "2026-08-12T13:00:00", true],
    ["after midnight, while the night is still open", "2026-08-13T00:10:00", true],
  ])("compares the hour of the bakery %s", (_, now, isClosed) => {
    expect(haveOrdersClosed(WEDNESDAY, untilOne, at(now))).toBe(isClosed);
  });
});

describe("asksAboutLateOrders", () => {
  const open = { productionDate: WEDNESDAY, stage: "open" as const };
  const late = at("2026-08-12T15:00:00");

  it("asks until somebody accepts the late orders of that night", () => {
    expect(asksAboutLateOrders(open, untilOne, late)).toBe(true);
    expect(asksAboutLateOrders(open, { ...untilOne, lateOrdersAcceptedOn: WEDNESDAY }, late)).toBe(false);
    expect(asksAboutLateOrders(open, { ...untilOne, lateOrdersAcceptedOn: "2026-08-11" }, late)).toBe(true);
  });

  it("has nothing to ask before the hour or when the orders are locked", () => {
    expect(asksAboutLateOrders(open, untilOne, at("2026-08-12T09:00:00"))).toBe(false);
    expect(asksAboutLateOrders({ ...open, stage: "picked" }, untilOne, late)).toBe(false);
  });
});
