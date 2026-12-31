import { describe, expect, it } from "vitest";
import type { findAttention } from "@/domain/attention";
import type { Catalog, Product } from "@/domain/catalog";
import type { NightStop } from "@/domain/night-floor";
import type { PastNight } from "@/domain/past-night";
import type { IngredientNeed, SuggestedPurchase } from "@/domain/purchasing";
import type { OpenPurchase } from "@/domain/stock";
import { needToBuy } from "@/domain/test-need";
import { closedRun, PLANT_WITH_TWO_STOPS } from "@/domain/test-night";
import { floorWith } from "@/domain/test-plant";
import type { UpkeepTask } from "@/domain/upkeep";
import { localizationFor } from "@/i18n/localization";
import { describeAttention } from "./describe-attention";

type AttentionItem = ReturnType<typeof findAttention>[number];

const mill = { id: "mill", name: "Mill", leadDays: 2 };

const roll: Product = {
  id: "roll",
  name: "Roll",
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};

const catalog: Catalog = {
  ingredients: ["Flour", "Sugar"].map((name) => needToBuy(name, 1).ingredient),
  suppliers: [mill],
  customers: [
    { id: "moon", name: "Moon Market", shortName: "Moon", segment: "supermarket" },
    { id: "sun", name: "Sun School", shortName: "Sun", segment: "institution" },
  ],
  products: [roll],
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
const laterRoute = { id: "route-2", leavesAt: 30 * 60, customerIds: [] };
const MONDAY = "2026-08-10";
const mondayNight: PastNight = {
  run: closedRun(MONDAY),
  floor: { ...floorWith({}), productionDate: MONDAY },
  plant: PLANT_WITH_TWO_STOPS,
  specialOrders: [],
};
const stopOf = (area: NightStop["area"], oven: number | null): NightStop => ({
  id: `stop-${area}`,
  area,
  oven,
  cause: "equipment",
  startedAt: "2026-08-12T23:00:00-03:00",
  minutes: null,
});
const heldAt = (cartNumber: number) => ({
  cartNumber,
  reading: { step: "baked" as const, celsius: 90, at: "2026-08-13T01:00:00-03:00" },
});
const highLeftovers = (customerId: string) => ({
  customerId,
  left: [{ productId: "roll", units: 1_200 }],
  usualUnits: 40,
});
const purchaseOf = (id: string, ...ingredientIds: string[]): OpenPurchase => ({
  id,
  supplierId: "mill",
  placedAt: "2026-08-07T12:00:00Z",
  expectedOn: MONDAY,
  isRest: false,
  items: ingredientIds.map((ingredientId) => ({ ingredientId, packs: 1, packPriceCents: 8_750 })),
});
const flourLot = { id: "lot", ingredientId: "flour", code: null, receivedOn: null, expiresOn: MONDAY };
const expiredFlour: IngredientNeed = {
  ...needToBuy("Flour", 0),
  unused: [{ lot: { ...flourLot, grams: 5_000, uses: [] }, grams: 5_000, isExpired: true }],
};
const lateUpkeep = (task: UpkeepTask, dueOn: string | null) => ({
  upkeep: { task, everyDays: 30, doneOn: [] },
  dueOn,
});
const dueToday = { orderBy: "2026-08-12", isDueToday: true };

const cases: { name: string; item: AttentionItem; en: [string, string]; pt: [string, string]; link: string }[] = [
  {
    name: "a route that a late rack holds",
    item: { ...lateRoute, cart: { number: 2, minutes: 40 }, stoppedMinutes: 0, isOvenStopped: false },
    en: ["The 4:30 AM route is 25 min late", "Rack 2 is 40 min late."],
    pt: ["A rota das 04:30 atrasa 25 min", "O carro 2 está 40 min atrasado."],
    link: "/production/oven",
  },
  {
    name: "a route that a stop of the oven holds",
    item: { ...lateRoute, cart: null, stoppedMinutes: 90, isOvenStopped: false },
    en: ["The 4:30 AM route is 25 min late", "The oven was stopped for 1 h 30 min tonight."],
    pt: ["A rota das 04:30 atrasa 25 min", "O forno ficou parado 1h30 nesta noite."],
    link: "/production/oven",
  },
  {
    name: "a route that waits for the oven to come back",
    item: { ...lateRoute, cart: null, stoppedMinutes: 0, isOvenStopped: true },
    en: ["The 4:30 AM route is 25 min late", "It gets later until the oven is back."],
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
  {
    name: "one oven that stopped",
    item: { kind: "stopped", ovens: 2, stops: [stopOf("oven", 2)] },
    en: ["oven 2 stopped since 11:00 PM", "Machine problem."],
    pt: ["forno 2 parado desde as 23:00", "Defeito na máquina."],
    link: "/production/oven",
  },
  {
    name: "several things that stopped",
    item: { kind: "stopped", ovens: 2, stops: [stopOf("oven", null), stopOf("packing", null)] },
    en: ["2 stops still open", "both ovens and packing."],
    pt: ["2 paradas ainda abertas", "os dois fornos e embalagem."],
    link: "/production/oven",
  },
  {
    name: "two routes that will be late",
    item: { ...lateRoute, others: 1, cart: null, stoppedMinutes: 0, isOvenStopped: false },
    en: ["The 4:30 AM route is 25 min late, and 1 more route", "Its bread comes out of the oven too late."],
    pt: ["A rota das 04:30 atrasa 25 min, e mais 1 rota também", "O pão dela sai tarde demais do forno."],
    link: "/production/oven",
  },
  {
    name: "a night where nothing was written",
    item: { kind: "nothing-written", since: 12 * 60, isNothingWritten: true },
    en: ["No rack written down since 12:00 PM", "Without it, the site does not know if the routes leave on time."],
    pt: ["Nenhum carro anotado desde as 12:00", "Sem isso, o site não sabe se as rotas saem na hora."],
    link: "/production/oven",
  },
  {
    name: "a night with its doughs written, and not its bread",
    item: { kind: "nothing-written", since: 24 * 60 + 10, isNothingWritten: false },
    en: [
      "No rack written down out of the oven since 12:10 AM",
      "Without it, the site does not know if the routes leave on time.",
    ],
    pt: [
      "Nenhuma estante anotada na saída do forno desde as 00:10",
      "Sem isso, o site não sabe se as rotas saem na hora.",
    ],
    link: "/production/oven",
  },
  {
    name: "doughs that are late",
    item: { kind: "dough-late", since: 12 * 60 + 20, carts: 3 },
    en: ["Late dough: 3 racks should already be in the cold room", "The first was due by 12:20 PM."],
    pt: ["Massa atrasada: 3 carros já deviam estar no frio", "O primeiro era para as 12:20."],
    link: "/production/oven",
  },
  {
    name: "a route that nobody saw leaving",
    item: { kind: "not-seen-leaving", waiting: [route], routes: [route] },
    en: ["The 4:30 AM route should have left", "Nobody marked the departure."],
    pt: ["A rota das 04:30 já devia ter saído", "Ninguém marcou a saída."],
    link: "/production",
  },
  {
    name: "several routes that nobody saw leaving",
    item: { kind: "not-seen-leaving", waiting: [route, laterRoute], routes: [route, laterRoute] },
    en: ["2 routes should have left", "4:30 AM route and 6:00 AM route. Nobody marked the departure."],
    pt: ["2 rotas já deviam ter saído", "rota das 04:30 e rota das 06:00. Ninguém marcou a saída."],
    link: "/production",
  },
  {
    name: "a rack that stopped",
    item: { kind: "carts-held", carts: [heldAt(3)] },
    en: ["Rack 3 stopped, at 90 °C", "Bake it a little longer and measure again."],
    pt: ["Carro 3 parado, a 90 °C", "Asse mais um pouco e meça de novo."],
    link: "/production/oven?item=cart-3",
  },
  {
    name: "several racks that stopped",
    item: { kind: "carts-held", carts: [heldAt(3), heldAt(4)] },
    en: ["2 racks stopped", "Rack 3 and Rack 4."],
    pt: ["2 carros parados", "Carro 3 e Carro 4."],
    link: "/production/oven",
  },
  {
    name: "two rooms out of their range",
    item: {
      kind: "rooms",
      readings: [
        { room: "cold-room", celsius: 8, at: "2026-08-12T23:00:00-03:00" },
        { room: "proofing", celsius: 20, at: "2026-08-12T23:05:00-03:00" },
      ],
    },
    en: ["cold room at 8 °C and proofing room at 20 °C", "Close the door, check the thermostat and measure again."],
    pt: ["câmara fria a 8 °C e estufa a 20 °C", "Feche a porta, confira o termostato e meça de novo."],
    link: "/production/oven?item=rooms",
  },
  {
    name: "a cold room that nobody measured",
    item: { kind: "cold-room-unread", minutes: 150 },
    en: ["Cold room not measured for 2 h 30 min", "There is dough in it. Measure the temperature."],
    pt: ["Câmara fria sem medir há 2h30", "Tem massa lá dentro. Meça a temperatura."],
    link: "/production/oven?item=rooms",
  },
  {
    name: "bread that cooled for too long",
    item: { kind: "packing", count: 2, oldestMinutes: 100, isTooLong: true, hasNoFreeRack: false },
    en: ["Time to pack: the oldest rack has been cooling for 1 h 40 min", "2 racks are cooling."],
    pt: ["Hora de embalar: a estante mais antiga esfria há 1h40", "2 estantes estão esfriando."],
    link: "/production/oven",
  },
  {
    name: "bread that cooled for too long, on the last free rack",
    item: { kind: "packing", count: 1, oldestMinutes: 100, isTooLong: true, hasNoFreeRack: true },
    en: [
      "Time to pack: the oldest rack has been cooling for 1 h 40 min",
      "1 rack is cooling. None is free for the next bread.",
    ],
    pt: [
      "Hora de embalar: a estante mais antiga esfria há 1h40",
      "1 estante está esfriando. Não sobra nenhuma para o próximo pão.",
    ],
    link: "/production/oven",
  },
  {
    name: "no free rack for the next bread",
    item: { kind: "packing", count: 2, oldestMinutes: 35, isTooLong: false, hasNoFreeRack: true },
    en: ["No free rack for the next bread", "2 racks are cooling. Pack the oldest one first."],
    pt: ["Nenhuma estante livre para o próximo pão", "2 estantes estão esfriando. Embale primeiro a mais antiga."],
    link: "/production/oven",
  },
  {
    name: "bread that came back with a defect",
    item: {
      kind: "returned-with-defect",
      deliveryDate: "2026-08-11",
      customers: [{ customerId: "moon", items: [{ productId: "roll", units: 12 }] }],
    },
    en: ["Moon Market returned 12 breads with a defect on Tuesday", "Roll."],
    pt: ["Moon Market devolveu 12 pães com defeito na terça", "Roll."],
    link: "/orders/leftovers?day=2026-08-11&item=moon",
  },
  {
    name: "several customers that returned bread with a defect",
    item: {
      kind: "returned-with-defect",
      deliveryDate: "2026-08-11",
      customers: ["moon", "sun"].map((customerId) => ({ customerId, items: [{ productId: "roll", units: 12 }] })),
    },
    en: ["2 customers returned bread with a defect on Tuesday", "Moon and Sun."],
    pt: ["2 clientes devolveram pão com defeito na terça", "Moon e Sun."],
    link: "/orders/leftovers?day=2026-08-11",
  },
  {
    name: "a customer with far more left than usual",
    item: { kind: "high-leftovers", deliveryDate: "2026-08-15", customers: [highLeftovers("moon")] },
    en: ["Moon Market had 1,200 breads left on Saturday", "Usually 40."],
    pt: ["Moon Market ficou com 1.200 pães sem vender no sábado", "O normal é 40."],
    link: "/orders/leftovers?day=2026-08-15&item=moon",
  },
  {
    name: "several customers with far more left than usual",
    item: {
      kind: "high-leftovers",
      deliveryDate: "2026-08-15",
      customers: [highLeftovers("moon"), highLeftovers("sun")],
    },
    en: ["2 customers had far more left than usual on Saturday", "Moon and Sun."],
    pt: ["2 clientes com sobra bem acima do normal no sábado", "Moon e Sun."],
    link: "/orders/leftovers?day=2026-08-15",
  },
  {
    name: "one customer that did not say what was left",
    item: {
      kind: "no-answer",
      deliveryDate: "2026-08-11",
      customers: [{ customerId: "moon" }],
      isNobody: false,
    },
    en: ["Moon Market has not said what was left on Tuesday", "The sales of that day only count after the answer."],
    pt: ["Moon Market não disse o que sobrou na terça", "As vendas desse dia só entram na conta depois da resposta."],
    link: "/orders/leftovers?day=2026-08-11&item=moon",
  },
  {
    name: "a delivery that nobody answered about",
    item: {
      kind: "no-answer",
      deliveryDate: "2026-08-11",
      customers: [{ customerId: "moon" }, { customerId: "sun" }],
      isNobody: true,
    },
    en: ["Nobody has said what was left on Tuesday", "The sales of that day only count after the answer."],
    pt: ["Ninguém disse o que sobrou na terça", "As vendas desse dia só entram na conta depois da resposta."],
    link: "/orders/leftovers?day=2026-08-11",
  },
  {
    name: "a customer that got less on a night of the past",
    item: {
      kind: "short-delivery",
      deliveries: [{ customerId: "moon", missing: [{ productId: "roll", units: 5 }] }],
      night: mondayNight,
    },
    en: ["Moon Market did not get 5 breads of the order", "Missing: Roll."],
    pt: ["Moon Market não recebeu 5 pães do pedido", "Faltou roll na entrega."],
    link: "/production/past-nights?item=2026-08-10",
  },
  {
    name: "one ingredient above the recipe on a night of the past",
    item: {
      kind: "above-recipe",
      difference: { costliest: flourAbove, others: [], costCents: 13_300, isLarge: true },
      night: mondayNight,
    },
    en: ["38 kg of flour more than the recipe", "Worth R$133."],
    pt: ["38 kg de flour a mais que a receita", "Valem R$ 133."],
    link: "/production/past-nights?item=2026-08-10",
  },
  {
    name: "tonight, when it does not fit in the oven",
    item: { kind: "full-oven", isTonight: true, nights: [{ productionDate: "2026-08-12", missingMinutes: 38 }] },
    en: ["Wednesday night does not fit in the oven: 38 min missing", "Lower the orders or start the oven earlier."],
    pt: ["A noite de quarta não cabe no forno: faltam 38 min", "Diminua os pedidos ou comece o forno mais cedo."],
    link: "/production/oven",
  },
  {
    name: "a later night that does not fit in the oven",
    item: { kind: "full-oven", isTonight: false, nights: [{ productionDate: "2026-08-15", missingMinutes: 70 }] },
    en: ["Saturday night does not fit in the oven: 1 h 10 min missing", "Lower the orders or start the oven earlier."],
    pt: ["A noite de sábado não cabe no forno: faltam 1h10", "Diminua os pedidos ou comece o forno mais cedo."],
    link: "/production/next-nights?item=2026-08-15",
  },
  {
    name: "a purchase that should be here",
    item: { kind: "overdue-purchase", purchases: [purchaseOf("purchase-1", "flour", "sugar")] },
    en: ["Late purchase: flour and sugar", "Was due on Monday, August 10."],
    pt: ["Compra atrasada: flour e sugar", "Era para ter chegado na segunda-feira, 10 de agosto."],
    link: "/inventory?item=receive-purchase-1",
  },
  {
    name: "several purchases that should be here",
    item: {
      kind: "overdue-purchase",
      purchases: [purchaseOf("purchase-1", "flour"), purchaseOf("purchase-2", "sugar", "flour")],
    },
    en: ["2 late purchases", "flour and sugar."],
    pt: ["2 compras atrasadas", "flour e sugar."],
    link: "/inventory",
  },
  {
    name: "an ingredient that expired",
    item: { kind: "unused-stock", needs: [expiredFlour] },
    en: ["Flour: 5 kg expired on Monday, August 10", "Worth R$18."],
    pt: ["Flour: 5 kg venceram na segunda, 10 de agosto", "Valem R$ 18."],
    link: "/inventory?item=flour",
  },
  {
    name: "the care of a machine that is late",
    item: { kind: "overdue-upkeep", overdue: [lateUpkeep("oven-service", "2026-08-10")] },
    en: ["oven service overdue", "It was due on Monday, August 10."],
    pt: ["revisão do forno atrasada", "Era para segunda, 10 de agosto."],
    link: "/production/oven?item=upkeep-oven-service",
  },
  {
    name: "two machines that wait for their care",
    item: {
      kind: "overdue-upkeep",
      overdue: [lateUpkeep("oven-service", "2026-08-10"), lateUpkeep("cold-room-cleaning", null)],
    },
    en: ["2 overdue equipment tasks", "oven service and cold room cleaning."],
    pt: ["2 cuidados com o equipamento atrasados", "revisão do forno e limpeza da câmara fria."],
    link: "/production/oven",
  },
  {
    name: "a bread that loses money",
    item: { kind: "sold-at-a-loss", products: [{ product: roll, unitCostCents: 70 }] },
    en: ["Roll loses money", "The ingredients cost R$0.70 and it sells for R$0.58."],
    pt: ["Roll dá prejuízo", "Os ingredientes custam R$ 0,70 e a venda é R$ 0,58."],
    link: "/products?item=roll",
  },
  {
    name: "a margin that fell",
    item: { kind: "smaller-margin", products: [{ product: roll, rate: 0.5, rateBefore: 0.6 }] },
    en: ["The margin of Roll fell to 50%", "It was 60% in the 7 days before."],
    pt: ["A margem de Roll caiu para 50%", "Era 60% nos 7 dias anteriores."],
    link: "/results?topic=margin&days=7",
  },
];

describe.each(cases)("$name", ({ item, en, pt, link }) => {
  it.each([
    ["en", "Thursday", en],
    ["pt-BR", "quinta", pt],
  ] as const)("is told in %s and leads to the right place", (language, deliveryDays, [fact, reason]) => {
    const row = describeAttention(localizationFor(language), item, catalog, deliveryDays);
    expect([row.fact, row.reason].map((text) => text.replaceAll("\u00a0", " "))).toEqual([fact, reason]);
    const joint = row.page.includes("?") ? "&" : "?";
    expect(row.item ? `${row.page}${joint}item=${row.item}` : row.page).toBe(link);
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
