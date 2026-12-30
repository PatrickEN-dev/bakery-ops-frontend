import { describe, expect, it } from "vitest";
import { testWords } from "./test-vocabulary";
import {
  areOneSlipApart,
  createColumnReader,
  isTotal,
  normalizeText,
  significantWords,
  sizeInGrams,
  unitIn,
} from "./words";

describe("text cleaning", () => {
  it.each([
    ["accents and case", "PÃO FRANCÊS", "pao frances"],
    ["accents typed as separate marks", "Pa\u0303o", "pao"],
    ["invisible characters", "\u202ePão\u200b\u00ad doce\ufeff", "pao doce"],
    ["punctuation and spaces that repeat", "  Arco -- do  Vale (Ltda.)", "arco do vale ltda"],
    ["letters of full width", "Ｓａｌ", "sal"],
  ])("ignores %s", (_, text, clean) => {
    expect(normalizeText(text)).toBe(clean);
  });

  it("keeps the words that tell a name, without fillers, sizes and repetitions", () => {
    expect(significantWords("The CHOC. cake, box of 12x85g, cake", testWords)).toEqual(["chocolate", "cake"]);
  });
});

describe("sizeInGrams", () => {
  it.each([
    ["Flour 25kg", 25_000],
    ["Flour 25 KG", 25_000],
    ["Yeast 500 g", 500],
    ["Yeast 24x500gr", 12_000],
    ["Yeast 2,5kg", 2_500],
    ["Oil 900 ml", null],
    ["Oil 18L", null],
    ["Flour type 1", null],
    ["Flour kg", null],
  ])("reads %s as %s", (text, grams) => {
    expect(sizeInGrams(text)).toBe(grams);
  });
});

describe("areOneSlipApart", () => {
  it.each([
    ["a wrong letter", "sereno", "seremo", true],
    ["a missing letter", "sereno", "sreno", true],
    ["an extra letter", "sereno", "serreno", true],
    ["two letters in the wrong order", "sereno", "seerno", true],
    ["a missing last letter", "sereno", "seren", true],
    ["two wrong letters", "sereno", "ceremo", false],
    ["two missing letters", "sereno", "sren", false],
    ["a wrong letter in a short word", "sal", "sol", false],
  ])("%s: %s and %s", (_, first, second, isSlip) => {
    expect(areOneSlipApart(first, second)).toBe(isSlip);
    expect(areOneSlipApart(second, first)).toBe(isSlip);
  });
});

describe("column titles", () => {
  const read = createColumnReader(testWords);

  it.each([
    ["Quantity", "units", true],
    ["QUANTITY (kg)", "units", true],
    ["New quantity 2", "units", true],
    ["Quantity sold", "history", true],
    ["Sale price", "salePrice", true],
    ["Price", "price", true],
    ["Customer", "customer", true],
    ["Customer code", "ignored", true],
    ["Quantity of people", "units", false],
    ["Croissant", null, false],
    ["x".repeat(101), null, true],
  ])("reads %s as %s, clear: %s", (title, meaning, isClear) => {
    expect(read(title)).toEqual({ meaning, isClear });
  });

  it("takes a word for a customer or a product only when it is the whole title", () => {
    expect(read("Product launch")).toMatchObject({ meaning: null });
  });
});

describe("units and totals", () => {
  it.each([
    ["12 dz", "dozen"],
    ["(KG)", "kilogram"],
    ["kgs", null],
    ["", null],
  ])("finds the unit in %j", (text, unit) => {
    expect(unitIn(text, testWords)).toBe(unit);
  });

  it("knows a total only when it is the whole cell", () => {
    expect(["TOTAL", "Grand total:", "Total wheat"].map((text) => isTotal(text, testWords))).toEqual([
      true,
      true,
      false,
    ]);
  });
});
