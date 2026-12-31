import { describe, expect, it } from "vitest";
import type { Product } from "@/domain/catalog";
import type { IngredientNeed, SuggestedPurchase } from "@/domain/purchasing";
import type { Supply } from "@/domain/supply";
import { needToBuy } from "@/domain/test-need";
import { localizationFor } from "@/i18n/localization";
import { describeSupply, describeWhatToBuy } from "./describe-supply";

const pizza: Product = {
  id: "pizza",
  name: "Pizza",
  kind: "pizza",
  bakedGrams: 550,
  salePriceCents: 2_200,
  orderStep: 5,
  recipe: { yieldUnits: 10, waterGrams: 0, items: [] },
};

const purchase = (names: string[], deadline: Partial<SuggestedPurchase> = {}): SuggestedPurchase => ({
  supplier: { id: "butcher", name: "Butcher", leadDays: 1 },
  needs: names.map((name) => needToBuy(name, 1)),
  neededOn: "2026-08-14",
  orderBy: "2026-08-13",
  isDueToday: false,
  isLate: false,
  ...deadline,
});
const [cheese, ham, sauce] = ["Cheese", "Ham", "Sauce"].map((name) => needToBuy(name, 1).ingredient);

describe("describeSupply", () => {
  it.each<[Supply, string, string]>([
    [{ kind: "in-stock" }, "Everything is here", "Tem tudo"],
    [{ kind: "to-buy", purchases: [purchase(["Cheese"])] }, "Not enough cheese", "Falta cheese"],
    [
      { kind: "to-buy", purchases: [purchase(["Cheese"]), purchase(["Ham"])] },
      "Not enough cheese and ham",
      "Faltam cheese e ham",
    ],
    [
      { kind: "to-buy", purchases: [purchase(["Cheese", "Ham", "Sauce"])] },
      "3 ingredients are missing",
      "Faltam 3 ingredientes",
    ],
    [{ kind: "later", from: "2026-08-15" }, "Buying starts on August 15", "Compra a partir de 15 de agosto"],
    [{ kind: "in-production" }, "In production", "Em produção"],
    [{ kind: "shipped", missing: [] }, "Shipped", "Saiu"],
    [
      { kind: "shipped", missing: [{ productId: "pizza", units: 5 }] },
      "Shipped with 5 pizzas less",
      "Saiu com 5 pizzas a menos",
    ],
  ])("tells %j", (supply, en, pt) => {
    expect(describeSupply(localizationFor("en"), supply, [pizza])).toBe(en);
    expect(describeSupply(localizationFor("pt-BR"), supply, [pizza])).toBe(pt);
  });

  it.each([
    ["the day", [cheese], false, "Cheese arrives on Thursday", "Cheese chega na quinta"],
    ["a late day", [cheese], true, "Cheese only arrives on Thursday", "Cheese só chega na quinta"],
    ["two of them", [cheese, ham], false, "Cheese and ham arrive on Thursday", "Cheese e ham chegam na quinta"],
    ["many", [cheese, ham, sauce], false, "3 ingredients arrive on Thursday", "3 ingredientes chegam na quinta"],
  ] as const)("tells when the ingredients arrive: %s", (_, arriving, isLate, en, pt) => {
    const ingredients = arriving.flatMap((ingredient) => ingredient ?? []);
    const supply: Supply = { kind: "on-the-way", ingredients, on: "2026-08-13", isLate };
    expect(describeSupply(localizationFor("en"), supply, [pizza])).toBe(en);
    expect(describeSupply(localizationFor("pt-BR"), supply, [pizza])).toBe(pt);
  });
});

describe("describeWhatToBuy", () => {
  it("says how much to buy and until when", () => {
    expect(describeWhatToBuy(localizationFor("en"), [purchase(["Cheese"])])).toBe(
      "Not enough cheese: 1 sack of 25\u00a0kg. Buy by Thursday, August 13.",
    );
    expect(describeWhatToBuy(localizationFor("pt-BR"), [purchase(["Cheese"]), purchase(["Ham"])])).toBe(
      "Faltam cheese e ham: 1 saco de 25\u00a0kg e 1 saco de 25\u00a0kg. Compre até quinta, 13 de agosto.",
    );
  });

  it("names each pack when there are too many ingredients to name first", () => {
    const three = [purchase(["Cheese", "Ham"]), purchase(["Sauce"])];
    expect(describeWhatToBuy(localizationFor("en"), three)).toBe(
      "3 ingredients are missing: 1 sack of cheese, 1 sack of ham, and 1 sack of sauce. Buy by Thursday, August 13.",
    );
    expect(describeWhatToBuy(localizationFor("pt-BR"), three)).toBe(
      "Faltam 3 ingredientes: 1 saco de cheese, 1 saco de ham e 1 saco de sauce. Compre até quinta, 13 de agosto.",
    );
  });

  it("says for how many orders the packs are, when all of them use each ingredient and nothing else does", () => {
    const orders = ["party", "fair"].map((id) => ({ id, customerName: id, deliveryDate: "2026-08-15", items: [] }));
    const chickenWith = (part: Partial<IngredientNeed> = {}): IngredientNeed => ({
      ...needToBuy("Chicken", 2),
      bookedGrams: 50_000,
      bookedBy: orders,
      ...part,
    });
    const told = (...needs: IngredientNeed[]) =>
      describeWhatToBuy(localizationFor("pt-BR"), [{ ...purchase([]), needs }]);
    expect(told(chickenWith())).toBe(
      "Falta chicken: 2 sacos de 25\u00a0kg, para 2 encomendas. Compre até quinta, 13 de agosto.",
    );
    expect(told(chickenWith(), chickenWith())).toContain(", para 2 encomendas.");
    expect(told(chickenWith(), chickenWith({ bookedBy: orders.slice(1) }))).not.toContain("encomenda");
    expect(told(chickenWith({ bookedBy: orders.slice(1) }))).not.toContain("encomenda");
    expect(told(chickenWith({ minimumGrams: 100 }))).not.toContain("encomenda");
  });

  it("says that it no longer arrives in time", () => {
    const late = purchase(["Cheese"], { orderBy: "2026-08-12", isDueToday: true, isLate: true });
    expect(describeWhatToBuy(localizationFor("pt-BR"), [late])).toBe(
      "Falta cheese: 1 saco de 25\u00a0kg. Compre hoje. Já não chega antes da noite de sexta.",
    );
  });
});
