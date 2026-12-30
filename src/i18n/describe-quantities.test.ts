import { describe, expect, it } from "vitest";
import type { Product, ProductKind } from "@/domain/catalog";
import { describeQuantities } from "./describe-quantities";
import { localizationFor } from "./localization";

const product = (id: string, kind: ProductKind): Product => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [] },
});
const products = [
  product("brigadeiro", "sweet"),
  product("coxinha", "savory"),
  product("margherita", "pizza"),
  product("roll", "bread"),
  product("loaf", "bread"),
];

describe("describeQuantities", () => {
  it.each<[string, Record<string, number>, string, string]>([
    ["adds the breads", { roll: 1_200, loaf: 30 }, "1,230 breads", "1.230 pães"],
    ["names one unit", { loaf: 1 }, "1 bread", "1 pão"],
    [
      "never adds two kinds together",
      { roll: 6_972, margherita: 40 },
      "6,972 breads and 40 pizzas",
      "6.972 pães e 40 pizzas",
    ],
    [
      "keeps the order of the kinds, not the order of the products",
      { brigadeiro: 1, coxinha: 1, margherita: 1, roll: 2 },
      "2 breads, 1 pizza, 1 savory snack, and 1 sweet",
      "2 pães, 1 pizza, 1 salgado e 1 doce",
    ],
    [
      "leaves out a kind without units",
      { roll: 0, coxinha: 500, brigadeiro: 300 },
      "500 savory snacks and 300 sweets",
      "500 salgados e 300 doces",
    ],
    ["still names what has no units", { coxinha: 0 }, "0 savory snacks", "0 salgados"],
    ["still says something about nothing", {}, "0 breads", "0 pães"],
  ])("%s", (_, units, english, portuguese) => {
    const quantities = Object.entries(units).map(([productId, count]) => ({ productId, units: count }));
    expect(describeQuantities(localizationFor("en"), quantities, products)).toBe(english);
    expect(describeQuantities(localizationFor("pt-BR"), quantities, products)).toBe(portuguese);
  });
});
