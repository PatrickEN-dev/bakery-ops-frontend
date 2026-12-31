import { describe, expect, it } from "vitest";
import type { findAttention } from "@/domain/attention";
import type { Catalog } from "@/domain/catalog";
import type { IngredientNeed, SuggestedPurchase } from "@/domain/purchasing";
import { needToBuy } from "@/domain/test-need";
import { localizationFor } from "@/i18n/localization";
import { describeAttention } from "./describe-attention";

type AttentionItem = ReturnType<typeof findAttention>[number];

const mill = { id: "mill", name: "Mill", leadDays: 2 };

const catalog: Catalog = {
  ingredients: ["Flour", "Sugar"].map((name) => needToBuy(name, 1).ingredient),
  suppliers: [mill],
  customers: [
    { id: "moon", name: "Moon Market", shortName: "Moon", segment: "supermarket" },
    { id: "sun", name: "Sun School", shortName: "Sun", segment: "institution" },
  ],
  products: [
    {
      id: "roll",
      name: "Roll",
      kind: "bread",
      bakedGrams: 50,
      salePriceCents: 58,
      orderStep: 10,
      recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
    },
  ],
};

const lastingSixDays = (name: string): IngredientNeed => ({
  ...needToBuy(name, 1),
  balanceGrams: 60_000,
  nights: ["2026-08-12", "2026-08-13", "2026-08-14", "2026-08-15", "2026-08-17", "2026-08-18"].map((productionDate) => {
    const deliveryDays = productionDate === "2026-08-15" ? 2 : 1;
    return { productionDate, deliveryDays, grams: deliveryDays * 10_000 };
  }),
  pendingGrams: 70_000,
  minimumGrams: 10_000,
});

const flourAbove = { ingredientId: "flour", grams: 38_000, costCents: 13_300 };
const sugarAbove = { ingredientId: "sugar", grams: 400, costCents: 1_000 };

const order = (customerId: string, units: number, usualUnits: number): CustomerOrderItem => ({
  customerId,
  quantities: [{ productId: "roll", units }],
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
  quantities: [{ productId: "roll", units: 5_346 }],
});
const reservedBy = (...customerNames: string[]): IngredientNeed => ({
  ...needToBuy("Chicken", 1),
  bookedGrams: 25_000,
  bookedBy: customerNames.map((customerName) => ({
    id: customerName,
    customerName,
    deliveryDate: "2026-08-19",
    items: [],
  })),
});
const shortStock = (ingredients: string[], deadline: Partial<SuggestedPurchase> = {}): AttentionItem => {
  const purchase = {
    supplier: mill,
    needs: ingredients.map(lastingSixDays),
    neededOn: "2026-08-18",
    orderBy: "2026-08-15",
    isDueToday: false,
    isLate: false,
    ...deadline,
  };
  return { kind: "short-stock", purchases: [purchase], mostUrgent: purchase };
};
const route = { id: "route-1", leavesAt: 28 * 60 + 30, customerIds: [] };
const lateRoute = {
  kind: "route-late",
  route,
  routes: [route],
  minutes: 25,
  others: 0,
} as const satisfies Partial<AttentionItem>;
const dueToday = { orderBy: "2026-08-12", isDueToday: true };

const cases: { name: string; item: AttentionItem; en: [string, string]; pt: [string, string]; link: string }[] = [
  {
    name: "a route that a late rack holds",
    item: { ...lateRoute, cart: { number: 2, minutes: 40 }, stoppedMinutes: 0, isOvenStopped: false },
    en: ["The 4:30 AM route leaves 25 min late", "Rack 2 is 40 min late."],
    pt: ["A rota das 04:30 atrasa 25 min", "O carro 2 está 40 min atrasado."],
    link: "/production/oven",
  },
  {
    name: "a route that a stop of the oven holds",
    item: { ...lateRoute, cart: null, stoppedMinutes: 90, isOvenStopped: false },
    en: ["The 4:30 AM route leaves 25 min late", "The oven was stopped for 1 h 30 min tonight."],
    pt: ["A rota das 04:30 atrasa 25 min", "O forno ficou parado 1h30 nesta noite."],
    link: "/production/oven",
  },
  {
    name: "a route that waits for the oven to come back",
    item: { ...lateRoute, cart: null, stoppedMinutes: 0, isOvenStopped: true },
    en: ["The 4:30 AM route leaves 25 min late", "It gets later until the oven is back."],
    pt: ["A rota das 04:30 atrasa 25 min", "O atraso cresce até o forno voltar."],
    link: "/production/oven",
  },
  {
    name: "customers that did not say what was left",
    item: {
      kind: "no-answer",
      deliveryDate: "2026-08-11",
      customers: [{ customerId: "moon" }, { customerId: "sun" }],
      isNobody: false,
    },
    en: ["2 customers have not said what was left on Tuesday", "Moon and Sun."],
    pt: ["2 clientes não disseram o que sobrou na terça", "Moon e Sun."],
    link: "/orders/leftovers?day=2026-08-11",
  },
  {
    name: "a cold room that is not cold",
    item: { kind: "rooms", readings: [{ room: "cold-room", celsius: 8, at: "2026-08-12T23:00:00-03:00" }] },
    en: ["cold room at 8 °C, at 11:00 PM", "Close the door, check the thermostat and measure again."],
    pt: ["câmara fria a 8 °C, às 23:00", "Feche a porta, confira o termostato e meça de novo."],
    link: "/production/oven?item=rooms",
  },
  {
    name: "a night that needs more racks than there are",
    item: { kind: "missing-carts", missing: 1, used: 41 },
    en: ["1 rack missing tonight", "The night uses 41 and the bakery has 40."],
    pt: ["Falta 1 carro nesta noite", "A noite usa 41 e a padaria tem 40."],
    link: "/production/oven",
  },
  {
    name: "one customer that got less",
    item: { kind: "short-delivery", deliveries: [{ customerId: "moon", missing: [{ productId: "roll", units: 1 }] }] },
    en: ["Moon Market did not get 1 bread of the order", "Missing: Roll."],
    pt: ["Moon Market não recebeu 1 pão do pedido", "Faltou roll na entrega."],
    link: "/orders?item=moon",
  },
  {
    name: "several customers that got less",
    item: {
      kind: "short-delivery",
      deliveries: ["moon", "sun"].map((customerId) => ({ customerId, missing: [{ productId: "roll", units: 5 }] })),
    },
    en: ["2 customers did not get everything they ordered", "Moon and Sun."],
    pt: ["2 clientes não receberam tudo o que pediram", "Moon e Sun."],
    link: "/orders",
  },
  {
    name: "bread that waits for a decision",
    item: {
      kind: "blocked-bread",
      productionDate: "2026-08-12",
      lot: "1208-01",
      otherCartNumbers: [2],
      loss: { id: "loss-1", productId: "roll", units: 480, cause: "suspect", destination: "held", cartNumber: 1 },
    },
    en: ["Lot 1208-01 blocked: 480 breads", "Roll, suspicion of contamination. Release it or throw it away."],
    pt: ["Lote 1208-01 bloqueado: 480 pães", "Roll, suspeita de contaminação. Libere ou descarte."],
    link: "/production?item=blocked-loss-1",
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
    item: shortStock(["Flour"]),
    en: ["Buy flour", "Lasts 6 days and has to last 8. Buy by Saturday."],
    pt: ["Comprar flour", "Dura 6 dias e precisa durar 8. Compre até sábado."],
    link: "/inventory",
  },
  {
    name: "two ingredients that do not last",
    item: shortStock(["Flour", "Sugar"]),
    en: ["Buy flour and sugar", "The first deadline is Saturday, August 15."],
    pt: ["Comprar flour e sugar", "O primeiro prazo é sábado, 15 de agosto."],
    link: "/inventory",
  },
  {
    name: "one ingredient that only a special order uses",
    item: shortStock([], { needs: [reservedBy("Lantern Party")] }),
    en: ["Buy chicken", "1 sack of 25 kg, for the special order of Lantern Party. Buy by Saturday."],
    pt: ["Comprar chicken", "1 saco de 25 kg, para a encomenda de Lantern Party. Compre até sábado."],
    link: "/inventory",
  },
  {
    name: "one ingredient that several special orders use",
    item: shortStock([], { needs: [reservedBy("Lantern Party", "Autumn Fair")] }),
    en: ["Buy chicken", "1 sack of 25 kg, for 2 special orders. Buy by Saturday."],
    pt: ["Comprar chicken", "1 saco de 25 kg, para 2 encomendas. Compre até sábado."],
    link: "/inventory",
  },
  {
    name: "one ingredient that has to be bought today",
    item: shortStock(["Flour"], dueToday),
    en: ["Buy flour", "Lasts 6 days and has to last 8. Buy today."],
    pt: ["Comprar flour", "Dura 6 dias e precisa durar 8. Compre hoje."],
    link: "/inventory",
  },
  {
    name: "several ingredients, the first of them to be bought today",
    item: shortStock(["Flour", "Sugar", "Salt"], dueToday),
    en: ["Buy 3 ingredients", "The first deadline is today."],
    pt: ["Comprar 3 ingredientes", "O primeiro prazo é hoje."],
    link: "/inventory",
  },
  {
    name: "a purchase that arrives after the night that needs it",
    item: {
      kind: "late-arrival",
      productionDate: "2026-08-13",
      ingredients: ["Salt", "Sugar"].map((name) => needToBuy(name, 0).ingredient),
    },
    en: [
      "Not enough salt and sugar for Thursday night",
      "What is missing is on the way. The night can only start when it arrives.",
    ],
    pt: [
      "Faltam salt e sugar para a noite de quinta",
      "O que falta já está a caminho. A noite só começa quando chegar.",
    ],
    link: "/inventory",
  },
  {
    name: "an order above the usual",
    item: { kind: "unusual-orders", orders: [order("moon", 1_374, 1_182)] },
    en: ["Moon Market ordered 16% more than usual", "1,374 breads. The usual for Thursday is 1,182."],
    pt: ["Moon Market pediu 16% a mais que o normal", "1.374 pães. O normal para quinta é 1.182."],
    link: "/orders?item=moon",
  },
  {
    name: "an order below the usual",
    item: { kind: "unusual-orders", orders: [order("moon", 50, 100)] },
    en: ["Moon Market ordered 50% less than usual", "50 breads. The usual for Thursday is 100."],
    pt: ["Moon Market pediu 50% a menos que o normal", "50 pães. O normal para quinta é 100."],
    link: "/orders?item=moon",
  },
  {
    name: "a customer that ordered nothing",
    item: { kind: "unusual-orders", orders: [order("moon", 0, 100)] },
    en: ["Moon Market ordered nothing", "The usual for Thursday is 100."],
    pt: ["Moon Market não pediu nada", "O normal para quinta é 100."],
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
    en: ["Monday, September 7, is a holiday", "5,346 breads are planned, the usual average. Check the plan."],
    pt: ["Segunda, 7 de setembro, é feriado", "Estão previstos 5.346 pães, a média de sempre. Confira o plano."],
    link: "/production/next-nights?item=2026-09-05",
  },
  {
    name: "a payday",
    item: specialDay("payday"),
    en: ["Monday is payday", "5,346 breads are planned, the usual average. It may sell more."],
    pt: ["Segunda é dia de pagamento", "Estão previstos 5.346 pães, a média de sempre. Pode vender mais."],
    link: "/production/next-nights?item=2026-09-05",
  },
];

describe.each(cases)("$name", ({ item, en, pt, link }) => {
  it.each([
    ["en", "Thursday", en],
    ["pt-BR", "quinta", pt],
  ] as const)("is told in %s and leads to the right place", (language, deliveryDays, [fact, reason]) => {
    const row = describeAttention(localizationFor(language), item, catalog, deliveryDays);
    expect([row.fact, row.reason].map((text) => text.replaceAll("\u00a0", " "))).toEqual([fact, reason]);
    expect(row.item ? `${row.page}?item=${row.item}` : row.page).toBe(link);
  });
});

describe("the mark of urgency", () => {
  it.each([
    ["is shown when the purchase has to be made today", dueToday, true],
    ["is not shown while there is time to buy", {}, false],
  ])("%s", (_, deadline, isUrgent) => {
    const row = describeAttention(localizationFor("en"), shortStock(["Flour"], deadline), catalog, "Thursday");
    expect(row.isUrgent).toBe(isUrgent);
  });
});
