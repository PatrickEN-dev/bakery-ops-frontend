import { describe, expect, it } from "vitest";
import type { findAttention } from "@/domain/attention";
import type { Catalog, Ingredient } from "@/domain/catalog";
import type { IngredientNeed } from "@/domain/purchasing";
import { localizationFor } from "@/i18n/localization";
import { describeAttention } from "./describe-attention";

type AttentionItem = ReturnType<typeof findAttention>[number];

const ingredient = (id: string, name: string): Ingredient => ({
  id,
  name,
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 8_750,
});
const flour = ingredient("flour", "Flour");
const sugar = ingredient("sugar", "Sugar");

const catalog: Catalog = {
  ingredients: [flour, sugar],
  suppliers: [{ id: "mill", name: "Mill" }],
  customers: [
    { id: "moon", name: "Moon Market", shortName: "Moon", segment: "supermarket" },
    { id: "sun", name: "Sun School", shortName: "Sun", segment: "institution" },
  ],
  products: [
    {
      id: "roll",
      name: "Roll",
      bakedGrams: 50,
      salePriceCents: 58,
      orderStep: 10,
      recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
    },
  ],
};

const need = (of: Ingredient): IngredientNeed => ({
  ingredient: of,
  balanceGrams: 60_000,
  orderedGrams: 0,
  availableGrams: 60_000,
  runGrams: 10_000,
  pendingGrams: 70_000,
  minimumGrams: 10_000,
  spareGrams: -20_000,
  missingGrams: 20_000,
  packsToBuy: 1,
});

const flourAbove = { ingredientId: "flour", grams: 38_000, costCents: 13_300 };
const sugarAbove = { ingredientId: "sugar", grams: 400, costCents: 1_000 };

const order = (customerId: string, units: number, usualUnits: number): CustomerOrderItem => ({
  customerId,
  units,
  usualUnits,
  difference: { direction: units > usualUnits ? "up" : "down", rate: units / usualUnits - 1 },
  isUnusual: true,
});
type CustomerOrderItem = Extract<AttentionItem, { kind: "unusual-orders" }>["orders"][number];

const specialDay = (occasion: "holiday" | "payday"): AttentionItem => ({
  kind: "special-day",
  occasion,
  deliveryDate: "2026-09-07",
  productionDate: "2026-09-05",
  units: 5_346,
});
const awaited = (of: Ingredient, packs: number) => ({ ingredient: of, packs, needWithout: need(of) });

const cases: { name: string; item: AttentionItem; en: [string, string]; pt: [string, string]; link: string }[] = [
  {
    name: "one customer that got less",
    item: { kind: "short-delivery", deliveries: [{ customerId: "moon", missingUnits: 1, productIds: ["roll"] }] },
    en: ["Moon Market did not get 1 unit of the order", "Missing: Roll."],
    pt: ["Moon Market não recebeu 1 pão do pedido", "Faltou roll na entrega."],
    link: "/orders?item=moon",
  },
  {
    name: "several customers that got less",
    item: {
      kind: "short-delivery",
      deliveries: ["moon", "sun"].map((customerId) => ({ customerId, missingUnits: 5, productIds: ["roll"] })),
    },
    en: ["2 customers did not get everything they ordered", "Moon and Sun."],
    pt: ["2 clientes não receberam tudo o que pediram", "Moon e Sun."],
    link: "/orders",
  },
  {
    name: "one ingredient above the recipe",
    item: { kind: "above-recipe", difference: { costliest: flourAbove, others: [], costCents: 13_300, isLarge: true } },
    en: ["38 kg of flour more than the recipe", "Worth R$133."],
    pt: ["38 kg de flour a mais que a receita", "Valem R$ 133."],
    link: "/production",
  },
  {
    name: "several ingredients above the recipe",
    item: {
      kind: "above-recipe",
      difference: { costliest: flourAbove, others: [sugarAbove], costCents: 14_300, isLarge: true },
    },
    en: ["38 kg of flour more than the recipe", "Worth R$143, with the other extra ingredients."],
    pt: ["38 kg de flour a mais que a receita", "Valem R$ 143, com os outros ingredientes a mais."],
    link: "/production",
  },
  {
    name: "one ingredient that does not last",
    item: { kind: "short-stock", needs: [need(flour)] },
    en: ["Not enough flour", "Lasts 6 days and has to last 8."],
    pt: ["Falta flour", "Dura 6 dias e precisa durar 8."],
    link: "/inventory",
  },
  {
    name: "two ingredients that do not last",
    item: { kind: "short-stock", needs: [need(flour), need(sugar)] },
    en: ["Not enough flour and sugar", "What is in stock does not cover the week."],
    pt: ["Faltam flour e sugar", "O que tem no estoque não cobre a semana."],
    link: "/inventory",
  },
  {
    name: "an order above the usual",
    item: { kind: "unusual-orders", orders: [order("moon", 1_374, 1_182)] },
    en: ["Moon Market ordered 16% more than usual", "1,374 units. The usual for Thursday is 1,182."],
    pt: ["Moon Market pediu 16% a mais que o normal", "1.374 pães. O normal para quinta é 1.182."],
    link: "/orders?item=moon",
  },
  {
    name: "an order below the usual",
    item: { kind: "unusual-orders", orders: [order("moon", 50, 100)] },
    en: ["Moon Market ordered 50% less than usual", "50 units. The usual for Thursday is 100."],
    pt: ["Moon Market pediu 50% a menos que o normal", "50 pães. O normal para quinta é 100."],
    link: "/orders?item=moon",
  },
  {
    name: "a customer that ordered nothing",
    item: { kind: "unusual-orders", orders: [order("moon", 0, 100)] },
    en: ["Moon Market ordered nothing", "The usual for Thursday is 100 units."],
    pt: ["Moon Market não pediu nada", "O normal para quinta é 100 pães."],
    link: "/orders?item=moon",
  },
  {
    name: "several unusual orders",
    item: { kind: "unusual-orders", orders: [order("moon", 50, 100), order("sun", 200, 100)] },
    en: ["2 customers ordered more or less than usual", "Moon and Sun."],
    pt: ["2 clientes pediram fora do normal", "Moon e Sun."],
    link: "/orders",
  },
  {
    name: "several unusual orders because of a holiday",
    item: {
      kind: "unusual-orders",
      orders: [order("moon", 50, 100), order("sun", 200, 100)],
      holiday: "2026-09-07",
    },
    en: ["2 customers ordered more or less than usual", "Monday is a holiday."],
    pt: ["2 clientes pediram fora do normal", "Segunda é feriado."],
    link: "/orders",
  },
  {
    name: "a holiday",
    item: specialDay("holiday"),
    en: ["Monday, September 7, is a holiday", "5,346 units are planned, the usual average. Check the plan."],
    pt: ["Segunda, 7 de setembro, é feriado", "Estão previstos 5.346 pães, a média de sempre. Confira o plano."],
    link: "/production/next-nights?item=2026-09-05",
  },
  {
    name: "a payday",
    item: specialDay("payday"),
    en: ["Monday is payday", "5,346 units are planned, the usual average. It may sell more."],
    pt: ["Segunda é dia de pagamento", "Estão previstos 5.346 pães, a média de sempre. Pode vender mais."],
    link: "/production/next-nights?item=2026-09-05",
  },
  {
    name: "one purchase on the way",
    item: { kind: "awaited-purchases", purchases: [[awaited(flour, 2)]] },
    en: ["2 sacks of flour on the way", "Without it, the stock lasts 6 days and has to last 8."],
    pt: ["2 sacos de flour a caminho", "Sem isso, o estoque dura 6 dias e precisa durar 8."],
    link: "/inventory",
  },
  {
    name: "two purchases on the way",
    item: { kind: "awaited-purchases", purchases: [[awaited(flour, 2)], [awaited(sugar, 1)]] },
    en: ["2 purchases on the way", "Without this, the stock does not cover the week."],
    pt: ["2 compras a caminho", "Sem isso, o estoque não cobre a semana."],
    link: "/inventory",
  },
];

describe.each(cases)("$name", ({ item, en, pt, link }) => {
  it.each([
    ["en", "Thursday", en],
    ["pt-BR", "quinta", pt],
  ] as const)("is told in %s and leads to the right place", (language, deliveryDays, [fact, reason]) => {
    const row = describeAttention(localizationFor(language), item, catalog, deliveryDays);
    expect([row.fact, row.reason.replaceAll("\u00a0", " ")]).toEqual([fact, reason]);
    expect(row.item ? `${row.page}?item=${row.item}` : row.page).toBe(link);
  });
});
