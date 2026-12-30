import { describe, expect, it } from "vitest";
import { dateFromSerial, isDateFormat, serialFromDate } from "./serial-date";

describe("dates stored as numbers", () => {
  it.each([
    ["the first day of the calendar of 1900", 1, false, "1900-01-01"],
    ["the day before the leap day that did not exist", 59, false, "1900-02-28"],
    ["the day after it", 61, false, "1900-03-01"],
    ["a day with an hour", 46_457.99, false, "2027-03-11"],
    ["the first day of the calendar of 1904", 0, true, "1904-01-01"],
    ["the same day in the calendar of 1904", 46_457 - 1_462, true, "2027-03-11"],
    ["a time without a day", 0.25, false, null],
    ["a negative number", -5, false, null],
    ["a number after the year 9999", 2_958_466, false, null],
  ])("reads %s", (_, serial, startsIn1904, date) => {
    expect(dateFromSerial(serial, startsIn1904)).toBe(date);
  });

  it.each(["1900-03-01", "2024-02-29", "2027-03-11"])("writes %s with the number that is read back", (date) => {
    expect(dateFromSerial(serialFromDate(date), false)).toBe(date);
  });

  it.each([
    ["dd/mm/yyyy", true],
    ['[$-416]d" de "mmmm', true],
    ["[h]:mm", true],
    ["General", false],
    ['0.0" dias"', false],
    ["0\\d", false],
    ["[Red]0.00", false],
    ['#,##0 "sacos"', false],
  ])("the format %s is a date: %s", (code, isDate) => {
    expect(isDateFormat(200, code)).toBe(isDate);
  });

  it("knows the numbers of the built-in formats", () => {
    expect([14, 22, 0, 2, 4, 49].map((id) => isDateFormat(id, undefined))).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });
});
