import { describe, expect, it } from "vitest";
import { addDays, USUAL_WORK_DAYS } from "@/domain/calendar";
import type { Customer, Product } from "@/domain/catalog";
import { PAST_SPECIAL_ORDERS, type DeliveryRecord } from "@/domain/history";
import type { ProductionRun } from "@/domain/production-run";
import type { Forecast } from "@/domain/purchasing";
import { localizationFor } from "@/i18n/localization";
import { nightOn } from "@/domain/test-night";
import { describeNight } from "./describe-night";

const WEDNESDAY = "2026-08-12";

const customers: Customer[] = [
  { id: "moon", name: "Moon Market", shortName: "Moon", segment: "supermarket" },
  { id: "sun", name: "Sun School", shortName: "Sun", segment: "institution" },
  { id: "party", name: "Lantern Party", shortName: "Lantern", segment: "special-order" },
  { id: "fair", name: "Autumn Fair", shortName: "Autumn", segment: "special-order" },
];

const orders = [
  { customerId: "moon", productId: "roll", units: 600, originalUnits: 600 },
  { customerId: "sun", productId: "roll", units: 400, originalUnits: 400 },
];
const open: ProductionRun = { ...nightOn(WEDNESDAY), stage: "open", orders };
const openWith = (...added: { customerId: string; productId: string; units: number }[]): ProductionRun => ({
  ...open,
  orders: [...orders, ...added.map((order) => ({ ...order, originalUnits: order.units }))],
});
const baked = (units: number) => ({
  picked: [],
  recipes: [],
  produced: [{ productId: "roll", units, unitCostCents: 15 }],
  pickedCostCents: 0,
  extraUse: [],
});
const dispatched = [
  { customerId: "moon", productId: "roll", units: 600 },
  { customerId: "sun", productId: "roll", units: 390 },
];

const roll: Product = {
  id: "roll",
  name: "Roll",
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [{ ingredientId: "flour", grams: 35_000 }] },
};

const forecastOf = (run: ProductionRun, flourGrams: number): Forecast => ({
  workDays: USUAL_WORK_DAYS,
  catalog: {
    suppliers: [{ id: "mill", name: "Mill", leadDays: 2 }],
    products: [roll, { ...roll, id: "margherita", kind: "pizza" }, { ...roll, id: "coxinha", kind: "savory" }],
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
  specialOrders: [],
  stock: {
    balances: [{ ingredientId: "flour", grams: flourGrams }],
    openPurchases: [],
    receipts: [],
    movements: [],
    lots: [],
  },
});

const historyOf = (usualUnits: number): DeliveryRecord[] =>
  Array.from({ length: 28 }, (_, index) => ({
    deliveryDate: addDays(WEDNESDAY, -index),
    productId: "roll",
    producedUnits: usualUnits,
    unitCostCents: 15,
    salePriceCents: 58,
    sales: [
      { customerId: "moon", dispatchedUnits: usualUnits, soldUnits: usualUnits },
      { customerId: PAST_SPECIAL_ORDERS, dispatchedUnits: 500, soldUnits: 500 },
    ],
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
    en: ["1,000 breads to bake", "For 2 customers. 25% more than usual for Thursday."],
    pt: ["1.000 pães para assar", "Para 2 clientes. 25% a mais que o normal para quinta."],
  },
  {
    name: "a night like the others",
    run: open,
    usualUnits: 1_000,
    en: ["1,000 breads to bake", "For 2 customers, as usual for Thursday."],
    pt: ["1.000 pães para assar", "Para 2 clientes, como é normal para quinta."],
  },
  {
    name: "a night without a past to compare with",
    run: open,
    en: ["1,000 breads to bake", "For 2 customers."],
    pt: ["1.000 pães para assar", "Para 2 clientes."],
  },
  {
    name: "a night with something else to bake",
    run: openWith({ customerId: "sun", productId: "margherita", units: 40 }),
    en: ["1,000 breads and 40 pizzas to bake", "For 2 customers."],
    pt: ["1.000 pães e 40 pizzas para assar", "Para 2 clientes."],
  },
  {
    name: "a night with something that is not baked",
    run: openWith({ customerId: "sun", productId: "coxinha", units: 500 }),
    en: ["1,000 breads and 500 savory snacks to make", "For 2 customers."],
    pt: ["1.000 pães e 500 salgados para fazer", "Para 2 clientes."],
  },
  {
    name: "a night with snacks for a regular customer, which do not make it busier than usual",
    run: openWith({ customerId: "sun", productId: "coxinha", units: 500 }),
    usualUnits: 1_000,
    en: ["1,000 breads and 500 savory snacks to make", "For 2 customers, as usual for Thursday."],
    pt: ["1.000 pães e 500 salgados para fazer", "Para 2 clientes, como é normal para quinta."],
  },
  {
    name: "a night with a special order, which does not make it busier than usual",
    run: openWith({ customerId: "party", productId: "margherita", units: 400 }),
    usualUnits: 800,
    en: [
      "1,000 breads and 400 pizzas to bake",
      "For 3 customers, with 1 special order. 25% more than usual for Thursday.",
    ],
    pt: [
      "1.000 pães e 400 pizzas para assar",
      "Para 3 clientes, com 1 encomenda. 25% a mais que o normal para quinta.",
    ],
  },
  {
    name: "a night with two special orders",
    run: openWith(
      { customerId: "party", productId: "coxinha", units: 300 },
      { customerId: "fair", productId: "coxinha", units: 200 },
    ),
    en: ["1,000 breads and 500 savory snacks to make", "For 4 customers, with 2 special orders."],
    pt: ["1.000 pães e 500 salgados para fazer", "Para 4 clientes, com 2 encomendas."],
  },
  {
    name: "a night that cannot start",
    run: open,
    flourGrams: 34_000,
    en: ["Not enough flour for Wednesday night", "The stock does not cover the 1,000 breads ordered."],
    pt: ["Falta flour para a noite de quarta", "O estoque não dá para 1.000 pães."],
  },
  {
    name: "a night in production",
    run: { ...open, stage: "picked", picked: [], recipes: [] },
    en: ["1,000 breads in production", "For 2 customers."],
    pt: ["1.000 pães em produção", "Para 2 clientes."],
  },
  {
    name: "less bread than ordered",
    run: { ...open, stage: "produced", ...baked(999) },
    en: ["999 breads ready", "1 bread is missing for the orders."],
    pt: ["999 pães prontos", "Falta 1 pão para os pedidos."],
  },
  {
    name: "more bread than ordered",
    run: { ...open, stage: "produced", ...baked(1_050) },
    en: ["1,050 breads ready", "50 breads more than ordered."],
    pt: ["1.050 pães prontos", "50 pães a mais que o pedido."],
  },
  {
    name: "a closed night with bread left",
    run: { ...open, stage: "dispatched", ...baked(1_000), dispatched },
    en: ["990 breads shipped to 2 customers", "10 breads stayed in the bakery, a loss of R$1.50."],
    pt: ["990 pães saíram para 2 clientes", "Ficaram 10 pães na padaria, uma perda de R$ 1,50."],
  },
  {
    name: "a closed night without losses",
    run: { ...open, stage: "dispatched", ...baked(990), dispatched },
    en: ["990 breads shipped to 2 customers", "Nothing that was made was left over."],
    pt: ["990 pães saíram para 2 clientes", "Nada do que foi feito sobrou."],
  },
];

describe.each(cases)("$name", ({ run, usualUnits, flourGrams = 1_000_000, en, pt }) => {
  it.each([
    ["en", en],
    ["pt-BR", pt],
  ] as const)("is told in %s", (language, [title, note]) => {
    const night = describeNight(localizationFor(language), {
      forecast: forecastOf(run, flourGrams),
      customers,
      history: usualUnits === undefined ? [] : historyOf(usualUnits),
      nextNight: undefined,
    });
    expect([night.title, night.note].map((text) => text.replaceAll("\u00a0", " "))).toEqual([title, note]);
  });
});
