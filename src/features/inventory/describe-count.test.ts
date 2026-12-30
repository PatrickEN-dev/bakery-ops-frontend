import { describe, expect, it } from "vitest";
import { localizationFor } from "@/i18n/localization";
import { describeCount } from "./describe-count";

const FLOUR = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack" as const,
  packGrams: 25_000,
  packPriceCents: 8_750,
};

describe("describeCount", () => {
  it.each([
    ["nothing typed", null, "Type kilograms. 1 sack = 25 kg", "Digite em quilos. 1 saco = 25 kg"],
    ["zero", 0, "Type kilograms. 1 sack = 25 kg", "Digite em quilos. 1 saco = 25 kg"],
    ["less than one pack", 24_000, "24 kg is less than 1 sack", "24 kg é menos de 1 saco"],
    ["packs and a rest", 40_000, "40 kg = 1 sack and 15 kg", "40 kg = 1 saco e 15 kg"],
    ["whole packs", 50_000, "50 kg = 2 sacks", "50 kg = 2 sacos"],
  ])("explains %s in both languages", (_, grams, en, pt) => {
    expect(describeCount(localizationFor("en"), FLOUR, grams)).toBe(en);
    expect(describeCount(localizationFor("pt-BR"), FLOUR, grams)).toBe(pt);
  });
});
