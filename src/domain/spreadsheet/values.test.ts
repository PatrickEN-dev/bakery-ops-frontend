import { describe, expect, it } from "vitest";
import type { Cell } from "./sheet";
import { testWords } from "./test-vocabulary";
import {
  amountText,
  dateAmong,
  dateOrderOf,
  decimalMarkOf,
  isOneOf,
  readAmount,
  readDate,
  type DateOrder,
  type DecimalMark,
} from "./values";

const text = (value: string): Cell => ({ kind: "text", text: value });
const dateIn = (value: string) => readDate(text(value), testWords);

describe("the text around a number", () => {
  it.each([
    ["1.234,56", { digits: "1.234,56", unitText: "", isMoney: false }],
    ["R$ 1.234,56", { digits: "1.234,56", unitText: "", isMoney: true }],
    ["r$90", { digits: "90", unitText: "", isMoney: true }],
    ["12 dz", { digits: "12", unitText: "dz", isMoney: false }],
    ["12,5kg", { digits: "12,5", unitText: "kg", isMoney: false }],
    ["1 234 567,8", { digits: "1234567,8", unitText: "", isMoney: false }],
    ["1\u00a0800", { digits: "1800", unitText: "", isMoney: false }],
    ["６０", { digits: "60", unitText: "", isMoney: false }],
  ])("reads %j", (value, amount) => {
    expect(amountText(value)).toEqual(amount);
  });

  it.each(["", "US$ 32,00", "1e5", "=900+900", "12 34", "5%", "#REF!", "Infinity", "12 kg net", "9".repeat(41)])(
    "does not take %j for a number",
    (value) => {
      expect(amountText(value)).toBeNull();
    },
  );
});

describe("readAmount", () => {
  it.each<[string, number]>([
    ["1.234,56", 1_234.56],
    ["1,234.56", 1_234.56],
    ["1.234.567,8", 1_234_567.8],
    ["1.234.567", 1_234_567],
    ["1,234,567", 1_234_567],
    ["0,5", 0.5],
    ["0.500", 0.5],
    ["12,5", 12.5],
    ["1234.567", 1_234.567],
    ["1800", 1_800],
    ["007", 7],
  ])("reads %s without help", (digits, amount) => {
    expect(readAmount(digits, null)).toBe(amount);
    expect(readAmount(digits, ",")).toBe(amount);
    expect(readAmount(digits, ".")).toBe(amount);
  });

  it.each<[string, DecimalMark | null, number | string]>([
    ["1.500", null, "unclear"],
    ["1,500", null, "unclear"],
    ["1.500", ",", 1_500],
    ["1.500", ".", 1.5],
    ["1,500", ",", 1.5],
    ["1,500", ".", 1_500],
  ])("reads %s with the decimal mark %s as %s", (digits, mark, amount) => {
    expect(readAmount(digits, mark)).toBe(amount);
  });

  it.each(["1.23.456", "12.34,5", "1.234,56,7", "0.123.456", "1,2,3", ",5", "5,", "1..5", "1.2345,6"])(
    "refuses the grouping of %s",
    (digits) => {
      expect(readAmount(digits, null)).toBeNull();
    },
  );
});

describe("decimalMarkOf", () => {
  it.each<[string, string[], DecimalMark | null]>([
    ["one number that has only one reading", ["1.500", "2,5"], ","],
    ["thousands twice in a number", ["1.500", "1.200.000"], ","],
    ["nothing but unclear numbers", ["1.500", "12", "2.250"], null],
    ["numbers that disagree", ["1,5", "2.5"], null],
  ])("decides a column by %s", (_, amounts, mark) => {
    expect(decimalMarkOf(amounts)).toBe(mark);
  });
});

describe("dates", () => {
  const march = ["2027-03-11", "2027-03-12"];

  it.each([
    ["11/03/2027"],
    ["11/03/27"],
    ["11/03"],
    ["11-3"],
    ["11.03.2027"],
    ["2027-03-11"],
    ["Delivery: 11/03/2027"],
    ["Orders of 11/03"],
  ])("finds the day of the bake in %j", (value) => {
    const reading = dateIn(value);
    expect(reading && dateAmong(reading, march, "dayFirst")).toBe("2027-03-11");
  });

  it("reads a date cell in only one way", () => {
    const reading = readDate({ kind: "date", date: "2027-03-11" }, testWords);
    expect(reading && dateAmong(reading, march, "monthFirst")).toBe("2027-03-11");
    expect(reading && dateAmong(reading, ["2027-11-03"], "dayFirst")).toBeNull();
  });

  it.each([
    "31/02/2027",
    "31/04",
    "2027-02-30",
    "00/00/2027",
    "45/13",
    "soon",
    "11",
    "1/2 pack of something much too long to be a date",
  ])("does not read %j", (value) => {
    expect(dateIn(value)).toBeNull();
  });

  it("reads 29 February only in a leap year", () => {
    expect([dateIn("29/02/2028"), dateIn("29/02/2027")].map((reading) => reading !== null)).toEqual([true, false]);
  });

  it.each<[string, string[], DateOrder | null]>([
    ["one day above twelve in the first place", ["11/03", "25/03"], "dayFirst"],
    ["one day above twelve in the second place", ["03/11", "03/25"], "monthFirst"],
    ["dates that all have two readings", ["11/03", "12/03"], null],
    ["dates that contradict each other", ["25/03", "03/25"], null],
    ["ISO dates, which say nothing about the others", ["2027-03-25", "11/03"], null],
  ])("decides the order of a column by %s", (_, values, order) => {
    expect(dateOrderOf(values.map(dateIn))).toBe(order);
  });

  it("finds a weekday only when the days have it once", () => {
    const friday = dateIn("Sexta-feira");
    expect(friday && dateAmong(friday, march, "dayFirst")).toBe("2027-03-12");
    expect(friday && dateAmong(friday, ["2027-03-12", "2027-03-19"], "dayFirst")).toBeNull();
    expect(friday && isOneOf(friday, march)).toBe(false);
  });

  it("does not take the same day of another year", () => {
    const reading = dateIn("11/03/2026");
    expect(reading && dateAmong(reading, march, "dayFirst")).toBeNull();
    expect(reading && isOneOf(reading, march)).toBe(false);
  });
});
