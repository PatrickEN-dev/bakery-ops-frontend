import { describe, expect, it } from "vitest";
import type { Customer, Ingredient, Product, ProductKind } from "@/domain/catalog";
import type { ClosedRun } from "@/domain/night-path";
import { localizationFor } from "@/i18n/localization";
import { nightOn } from "@/domain/test-night";
import { describeClosedNight } from "./describe-closed-night";

const ingredient = (id: string, name: string): Ingredient => ({
  id,
  name,
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 8_750,
});
const product = (id: string, kind: ProductKind): Product => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [] },
});
const catalog = {
  ingredients: [ingredient("flour", "Flour"), ingredient("yeast", "Yeast"), ingredient("salt", "Salt")],
  products: [product("roll", "bread"), product("margherita", "pizza")],
  customers: ["Moon", "Sun"].map((shortName): Customer => ({
    id: shortName.toLowerCase(),
    name: `${shortName} Market`,
    shortName,
    segment: "supermarket",
  })),
};

const rightNight: ClosedRun = {
  ...nightOn("2026-08-12"),
  stage: "dispatched",
  orders: [{ customerId: "moon", productId: "roll", units: 1_000, originalUnits: 1_000 }],
  picked: [{ ingredientId: "flour", grams: 100_000, packGrams: 25_000, packPriceCents: 8_750 }],
  recipes: [],
  produced: [{ productId: "roll", units: 1_000, unitCostCents: 15.1 }],
  pickedCostCents: 35_000,
  extraUse: [],
  dispatched: [{ customerId: "moon", productId: "roll", units: 1_000 }],
};
const flourAbove = { ingredientId: "flour", grams: 12_340, costCents: 4_319 };
const oneMissing = [{ customerId: "moon", productId: "roll", units: 990 }];

const cases: { name: string; run: ClosedRun; en: [string, string]; pt: [string, string] }[] = [
  {
    name: "one ingredient above the recipe",
    run: { ...rightNight, extraUse: [flourAbove] },
    en: ["12 kg of flour more than the recipe", "Worth R$43. Production gave 87.7% of what the recipes give."],
    pt: ["12 kg de flour a mais que a receita", "Valem R$ 43. A produção rendeu 87,7% do que as receitas dão."],
  },
  {
    name: "more than one ingredient above the recipe",
    run: { ...rightNight, extraUse: [flourAbove, { ingredientId: "yeast", grams: 430, costCents: 774 }] },
    en: [
      "12 kg of flour more than the recipe",
      "Worth R$51, with the other extra ingredients. Production gave 87.2% of what the recipes give.",
    ],
    pt: [
      "12 kg de flour a mais que a receita",
      "Valem R$ 51, com os outros ingredientes a mais. A produção rendeu 87,2% do que as receitas dão.",
    ],
  },
  {
    name: "an ingredient below the recipe",
    run: { ...rightNight, extraUse: [{ ingredientId: "flour", grams: -9_500, costCents: -3_325 }] },
    en: ["9.5 kg of flour less than the recipe", "Check the scale or the recipe."],
    pt: ["9,5 kg de flour a menos que a receita", "Confira a balança ou a receita."],
  },
  {
    name: "a customer that got less",
    run: { ...rightNight, dispatched: oneMissing },
    en: ["10 breads fewer than ordered", "Moon got less."],
    pt: ["10 pães a menos que o pedido", "Faltou para Moon."],
  },
  {
    name: "bread that stayed in the bakery",
    run: { ...rightNight, produced: [{ productId: "roll", units: 1_010, unitCostCents: 15.1 }] },
    en: ["Night closed, with a loss of R$1.51", "10 breads stayed in the bakery."],
    pt: ["Noite fechada, com perda de R$ 1,51", "10 pães ficaram na padaria."],
  },
  {
    name: "a small difference from the recipes",
    run: { ...rightNight, extraUse: [{ ingredientId: "salt", grams: 40, costCents: 14 }] },
    en: ["Night closed, without loss", "The difference from the recipes was small, and nothing was left over."],
    pt: ["Noite fechada, sem perda", "A diferença para as receitas foi pequena, e nada sobrou."],
  },
  {
    name: "a right night",
    run: rightNight,
    en: ["Night closed, without loss", "Production gave what the recipes ask for, and nothing was left over."],
    pt: ["Noite fechada, sem perda", "A produção rendeu o que as receitas pedem, e nada sobrou."],
  },
  {
    name: "nothing made",
    run: { ...rightNight, orders: [], produced: [], dispatched: [] },
    en: ["Night closed without production", "No unit was counted or shipped."],
    pt: ["Noite fechada sem produção", "Nenhuma unidade foi contada nem saiu."],
  },
];

const describeIn = (language: string, run: ClosedRun) => {
  const { title, note, parts } = describeClosedNight(localizationFor(language), run, catalog, {
    total: 1,
    unwritten: 0,
  });
  const plain = (text: string) => text.replaceAll("\u00a0", " ");
  const path = parts.map((part) =>
    plain(part.kind === "no-loss" ? part.text : [part.label, part.value, ...(part.details ?? [])].join(" | ")),
  );
  return { answer: [plain(title), plain(note)], path };
};

describe.each(cases)("a closed night with $name", ({ run, en, pt }) => {
  it.each([
    ["en", en],
    ["pt-BR", pt],
  ] as const)("is told in %s", (language, answer) => {
    expect(describeIn(language, run).answer).toEqual(answer);
  });
});

describe("the path of a closed night", () => {
  it("goes from the stock to the customers and says where nothing was lost", () => {
    expect(describeIn("pt-BR", rightNight).path).toEqual([
      "Saiu do estoque | R$ 350 | 100,0 kg",
      "A produção rendeu o que as receitas pedem.",
      "Produzido | R$ 350 | 1.000 pães",
      "Nada ficou na padaria.",
      "Para os clientes | R$ 350 | 1.000 pães",
    ]);
  });

  it("names at most two ingredients above the recipes and shows the ones below on their own", () => {
    const extraUse = [
      { ingredientId: "yeast", grams: 430, costCents: 774 },
      flourAbove,
      { ingredientId: "salt", grams: 40, costCents: 14 },
    ];
    expect(describeIn("en", { ...rightNight, extraUse }).path.slice(1, 3)).toEqual([
      "Above the recipes | R$51 | 12 kg of flour | 0.4 kg of yeast",
      "Made | R$299 | 1,000 breads",
    ]);
    const mixed = [flourAbove, { ingredientId: "yeast", grams: -430, costCents: -774 }];
    expect(describeIn("en", { ...rightNight, extraUse: mixed }).path.slice(1, 4)).toEqual([
      "Above the recipes | R$43 | 12 kg of flour",
      "Below the recipes | R$7.74 | 0.4 kg of yeast",
      "Made | R$315 | 1,000 breads",
    ]);
  });

  it("tells what is missing for the orders and what stayed in the bakery", () => {
    const run = {
      ...rightNight,
      produced: [{ productId: "roll", units: 991, unitCostCents: 15 }],
      dispatched: oneMissing,
    };
    expect(describeIn("en", run).path.slice(2)).toEqual([
      "Made | R$350 | 991 breads | 9 breads fewer than ordered",
      "Left in the bakery | R$0.15 | 1 bread",
      "For the customers | R$350 | 990 breads",
    ]);
  });

  it("counts each kind of product by its name", () => {
    const run: ClosedRun = {
      ...rightNight,
      orders: [...rightNight.orders, { customerId: "sun", productId: "margherita", units: 40, originalUnits: 40 }],
      produced: [...rightNight.produced, { productId: "margherita", units: 38, unitCostCents: 800 }],
      dispatched: [...rightNight.dispatched, { customerId: "sun", productId: "margherita", units: 37 }],
    };
    expect(describeIn("pt-BR", run).answer).toEqual(["3 pizzas a menos que o pedido", "Faltou para Sun."]);
    expect(describeIn("en", run).path.slice(2)).toEqual([
      "Made | R$350 | 1,000 breads and 38 pizzas | 2 pizzas fewer than ordered",
      "Left in the bakery | R$8.00 | 1 pizza",
      "For the customers | R$342 | 1,000 breads and 37 pizzas",
    ]);
  });
});
