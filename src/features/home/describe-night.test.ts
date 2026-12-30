import { describe, expect, it } from "vitest";
import { addDays } from "@/domain/calendar";
import type { DeliveryRecord } from "@/domain/history";
import type { ProductionRun } from "@/domain/production-run";
import type { Forecast } from "@/domain/purchasing";
import { localizationFor } from "@/i18n/localization";
import { describeNight } from "./describe-night";

const WEDNESDAY = "2026-08-12";

const orders = [
  { customerId: "moon", productId: "roll", units: 600, originalUnits: 600 },
  { customerId: "sun", productId: "roll", units: 400, originalUnits: 400 },
];
const open: ProductionRun = { productionDate: WEDNESDAY, stage: "open", orders };
const baked = (units: number) => ({
  picked: [],
  produced: [{ productId: "roll", units, unitCostCents: 15 }],
  pickedCostCents: 0,
  extraUse: [],
});
const dispatched = [
  { customerId: "moon", productId: "roll", units: 600 },
  { customerId: "sun", productId: "roll", units: 390 },
];

const forecastOf = (run: ProductionRun, flourGrams: number): Forecast => ({
  catalog: {
    suppliers: [{ id: "mill", name: "Mill", leadDays: 2 }],
    products: [
      {
        id: "roll",
        name: "Roll",
        bakedGrams: 50,
        salePriceCents: 58,
        orderStep: 10,
        recipe: { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: 35_000 }] },
      },
    ],
    ingredients: [
      {
        id: "flour",
        name: "Flour",
        supplierId: "mill",
        packKind: "sack",
        packGrams: 25_000,
        packPriceCents: 8_750,
      },
    ],
  },
  run,
  plannedDeliveries: [],
  stock: { balances: [{ ingredientId: "flour", grams: flourGrams }], openPurchases: [], receipts: [], movements: [] },
});

const historyOf = (usualUnits: number): DeliveryRecord[] =>
  Array.from({ length: 28 }, (_, index) => ({
    deliveryDate: addDays(WEDNESDAY, -index),
    productId: "roll",
    producedUnits: usualUnits,
    unitCostCents: 15,
    salePriceCents: 58,
    sales: [{ customerId: "moon", dispatchedUnits: usualUnits, soldUnits: usualUnits }],
  }));

const cases: {
  name: string;
  run: ProductionRun;
  usualUnits?: number;
  flourGrams?: number;
  en: [string, string];
  pt: [string, string];
}[] = [
  {
    name: "a night above the usual",
    run: open,
    usualUnits: 800,
    en: ["1,000 units to bake", "For 2 customers. 25% more than usual for Thursday."],
    pt: ["1.000 pães para assar", "Para 2 clientes. 25% a mais que o normal para quinta."],
  },
  {
    name: "a night like the others",
    run: open,
    usualUnits: 1_000,
    en: ["1,000 units to bake", "For 2 customers, as usual for Thursday."],
    pt: ["1.000 pães para assar", "Para 2 clientes, como é normal para quinta."],
  },
  {
    name: "a night without a past to compare with",
    run: open,
    en: ["1,000 units to bake", "For 2 customers."],
    pt: ["1.000 pães para assar", "Para 2 clientes."],
  },
  {
    name: "a night that cannot start",
    run: open,
    flourGrams: 34_000,
    en: ["Not enough flour for Wednesday night", "The stock does not cover the 1,000 units ordered."],
    pt: ["Falta flour para a noite de quarta", "O estoque não dá para os 1.000 pães pedidos."],
  },
  {
    name: "a night in production",
    run: { ...open, stage: "picked", picked: [] },
    en: ["1,000 units in production", "For 2 customers."],
    pt: ["1.000 pães em produção", "Para 2 clientes."],
  },
  {
    name: "less bread than ordered",
    run: { ...open, stage: "produced", ...baked(999) },
    en: ["999 units baked", "1 unit is missing for the orders."],
    pt: ["999 pães assados", "Falta 1 pão para os pedidos."],
  },
  {
    name: "more bread than ordered",
    run: { ...open, stage: "produced", ...baked(1_050) },
    en: ["1,050 units baked", "50 more than ordered."],
    pt: ["1.050 pães assados", "50 a mais que o pedido."],
  },
  {
    name: "a closed night with bread left",
    run: { ...open, stage: "dispatched", ...baked(1_000), dispatched },
    en: ["990 units shipped to 2 customers", "10 units stayed in the bakery, a loss of R$1.50."],
    pt: ["990 pães saíram para 2 clientes", "Ficaram 10 pães na padaria, uma perda de R$ 1,50."],
  },
  {
    name: "a closed night without losses",
    run: { ...open, stage: "dispatched", ...baked(990), dispatched },
    en: ["990 units shipped to 2 customers", "Everything baked was shipped."],
    pt: ["990 pães saíram para 2 clientes", "Tudo que foi assado saiu."],
  },
];

describe.each(cases)("$name", ({ run, usualUnits, flourGrams = 1_000_000, en, pt }) => {
  it.each([
    ["en", en],
    ["pt-BR", pt],
  ] as const)("is told in %s", (language, [title, note]) => {
    const night = describeNight(localizationFor(language), {
      forecast: forecastOf(run, flourGrams),
      history: usualUnits === undefined ? [] : historyOf(usualUnits),
      nextNight: undefined,
    });
    expect([night.title, night.note].map((text) => text.replaceAll("\u00a0", " "))).toEqual([title, note]);
  });
});
