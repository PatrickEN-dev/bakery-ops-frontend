import { describe, expect, it } from "vitest";
import { createFormat } from "./format";
import { LANGUAGES } from "./languages";
import { parseDecimal, parseWholeNumber } from "./parse-number";

describe("parseDecimal", () => {
  it.each([
    ["1,500", "en", 1_500],
    ["1.500", "en", 1.5],
    ["1.500", "pt-BR", 1_500],
    ["1,500", "pt-BR", 1.5],
    ["0,750", "en", 0.75],
    ["0.750", "pt-BR", 0.75],
    ["1.234,56", "pt-BR", 1_234.56],
    ["1,234.56", "en", 1_234.56],
    ["163.4", "pt-BR", 163.4],
    ["163,4", "en", 163.4],
    ["", "en", null],
    ["-5", "en", null],
    ["12abc", "pt-BR", null],
    ["1,2,3", "en", null],
    ["1e3", "en", null],
  ] as const)("reads %j in %s as %s", (text, language, expected) => {
    expect(parseDecimal(text, language)).toBe(expected);
  });
});

describe("parseWholeNumber", () => {
  it.each([
    ["2000", "en", 2_000],
    ["2,000", "en", 2_000],
    ["2.000", "pt-BR", 2_000],
    [" 1 750 ", "en", 1_750],
    ["0", "en", 0],
    ["2.000", "en", null],
    ["2,000", "pt-BR", null],
    ["2.0", "en", null],
    ["2,000.0", "en", null],
    ["", "en", null],
  ] as const)("reads %j in %s as %s", (text, language, expected) => {
    expect(parseWholeNumber(text, language)).toBe(expected);
  });
});

it.each(LANGUAGES)("reads back every number it writes in %s", (language) => {
  const format = createFormat(language);
  for (const value of [0, 7, 58, 1_400, 23_456, 99_999]) {
    expect(parseWholeNumber(format.units(value), language)).toBe(value);
    expect(parseDecimal(format.priceInput(value), language)).toBe(value / 100);
    expect(parseDecimal(format.scaleKilograms(value * 10), language)).toBe(value / 100);
  }
});
