import { describe, expect, it } from "vitest";
import { createFormat } from "./format";

describe("dates in Portuguese", () => {
  const format = createFormat("pt-BR");

  it("writes the first day of a month as an ordinal", () => {
    expect(format.fullDate("2026-08-01")).toBe("sábado, 1º de agosto");
    expect(format.dayAndMonth("2026-08-01")).toBe("1º de agosto");
    expect(format.dateRange("2026-07-28", "2026-08-01")).toContain("1º de agosto");
    expect(format.dateRange("2026-09-01", "2026-09-07")).toMatch(/^1º\s–\s7 de setembro$/);
    expect(format.dateRange("2026-08-11", "2026-08-21")).toMatch(/^11\s–\s21 de agosto$/);
  });

  it.each(["2026-08-11", "2026-08-21", "2026-08-31"])("leaves %s as it is", (date) => {
    expect(format.dayAndMonth(date)).toBe(`${Number(date.slice(8))} de agosto`);
  });
});

it("does not touch the dates in English", () => {
  expect(createFormat("en").dayAndMonth("2026-08-01")).toBe("August 1");
});

it("rounds a weight and a price to what a person reads, without hiding a small one", () => {
  const { roundedKilograms, roundedPrice } = createFormat("en");
  expect([360_400, 38_100, 9_940, 430, 40].map(roundedKilograms)).toEqual(["360", "38", "9.9", "0.4", "0.04"]);
  expect([14_316, 1_000, 774, 5].map(roundedPrice)).toEqual(["R$143", "R$10", "R$7.74", "R$0.05"]);
});

it("shortens a price only from one thousand on, and never shows a single decimal of a real", () => {
  const plain = (text: string) => text.replaceAll("\u00a0", " ");
  const { shortPrice } = createFormat("pt-BR");
  expect(plain(shortPrice(65_230))).toBe("R$ 652");
  expect(plain(shortPrice(14_232_000))).toBe("R$ 142,3 mil");
});
