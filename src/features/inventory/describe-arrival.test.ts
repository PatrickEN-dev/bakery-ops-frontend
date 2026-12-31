import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "@/domain/catalog";
import type { OpenPurchase, PricedItem } from "@/domain/stock";
import { localizationFor } from "@/i18n/localization";
import { describeArrivalDoubt, describePriceEffect, describeReceipt } from "./describe-arrival";

const english = localizationFor("en");
const portuguese = localizationFor("pt-BR");

const flour: Ingredient = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 8_750,
};
const premix: Ingredient = { ...flour, id: "premix", name: "Premix", packPriceCents: 16_250 };
const ingredients = [flour, premix];

const FLOUR = { ingredientId: "flour", packs: 40, packPriceCents: 8_750 };
const PREMIX = { ingredientId: "premix", packs: 3, packPriceCents: 16_250 };

const purchase: OpenPurchase = {
  id: "purchase-1",
  supplierId: "mill",
  placedAt: "2026-08-11T12:00:00Z",
  expectedOn: "2026-08-13",
  isRest: false,
  items: [FLOUR, PREMIX],
};

const receiptOf = (arrived: PricedItem[]) => ({
  purchase,
  arrived,
  movementIds: [],
  balancesAfter: [],
  pricesBefore: {},
  pricedOnBefore: {},
});

describe("describeReceipt", () => {
  it.each([
    ["everything", [FLOUR, PREMIX], "Received: 40 sacks of flour and 3 sacks of premix."],
    ["a sack more", [FLOUR, { ...PREMIX, packs: 4 }], "Received: 40 sacks of flour and 4 sacks of premix."],
    [
      "a part of one item",
      [FLOUR, { ...PREMIX, packs: 1 }],
      "Received: 40 sacks of flour and 1 of 3 sacks of premix. The rest stays on the way.",
    ],
    ["one of two items", [FLOUR], "Received: 40 sacks of flour. The rest stays on the way."],
  ])("says what came in when it was %s", (_, arrived, text) => {
    expect(describeReceipt(english, receiptOf(arrived), ingredients)).toBe(text);
  });

  it("says it in Portuguese", () => {
    expect(describeReceipt(portuguese, receiptOf([{ ...PREMIX, packs: 1 }]), ingredients)).toBe(
      "Recebido: 1 de 3 sacos de premix. O resto continua a caminho.",
    );
  });
});

describe("describePriceEffect", () => {
  const breadWith = (id: string, name: string, ingredientId: string): Product => ({
    id,
    name,
    kind: "bread",
    bakedGrams: 50,
    salePriceCents: 200,
    orderStep: 10,
    recipe: { yieldUnits: 100, waterGrams: 0, items: [{ ingredientId, grams: 10_000 }] },
  });
  const products = [
    breadWith("roll", "Roll", "flour"),
    breadWith("loaf", "Loaf", "flour"),
    breadWith("bun", "Bun", "premix"),
  ];
  const effectOf = (flourCents: number, premixCents: number) =>
    describePriceEffect(
      english,
      purchase,
      [
        { ...FLOUR, packPriceCents: flourCents },
        { ...PREMIX, packPriceCents: premixCents },
      ],
      { products, ingredients },
    );

  it.each([
    ["nothing when the prices are the ordered ones", 8_750, 16_250, null],
    ["the cost before and after of the only product", 8_750, 18_750, "The cost of Bun goes from R$0.65 to R$0.75."],
    ["only the product when the cost moves less than a cent", 8_750, 16_260, "Changes the cost of Bun"],
    ["how many products change", 9_000, 18_750, "Changes the cost of 3 products"],
  ])("says %s", (_, flourCents, premixCents, text) => {
    expect(effectOf(flourCents, premixCents)).toBe(text);
  });
});

describe("describeArrivalDoubt", () => {
  it("puts what arrived beside what was ordered", () => {
    const doubt = { ingredientId: "premix", ordered: 1, arrived: 3 };
    expect(describeArrivalDoubt(english, { ...doubt, about: "packs" }, ingredients)).toEqual({
      name: "Premix",
      now: "3 sacks",
      expected: "1 sack",
    });
    expect(describeArrivalDoubt(english, { ...doubt, about: "price" }, ingredients)).toEqual({
      name: "Price of premix",
      now: "R$0.03",
      expected: "R$0.01",
    });
  });
});
