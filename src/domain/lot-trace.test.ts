import { describe, expect, it } from "vitest";
import type { SearchedNight } from "./bread-lot";
import { lotsInBread, receiversOf, traceLot } from "./lot-trace";
import type { CustomerQuantity } from "./production-run";
import type { Lot } from "./stock";
import { closedRun, nightOn, ORDERED, ordersFor, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";

const MONDAY = "2026-08-10";
const TUESDAY = "2026-08-11";
const WEDNESDAY = "2026-08-12";

const catalog = { products: ROLL_AND_CROQUETTE, ingredients: [] };
const recipeWith = (...ingredientIds: string[]) => ({
  yieldUnits: 1_000,
  waterGrams: 0,
  items: ingredientIds.map((ingredientId) => ({ ingredientId, grams: 1_000 })),
});
const recipes = [
  { productId: "roll", recipe: recipeWith("flour", "yeast") },
  { productId: "croquette", recipe: recipeWith("flour", "chicken") },
];

const lotOfIngredient = (id: string, ingredientId: string, usedOn: Record<string, number>): Lot => ({
  id,
  ingredientId,
  receivedOn: "2026-07-15",
  expiresOn: null,
  code: id,
  grams: 0,
  uses: Object.entries(usedOn).map(([productionDate, grams]) => ({
    movementId: productionDate,
    productionDate,
    grams,
  })),
});
const line = (customerId: string, productId: string, units: number): CustomerQuantity => ({
  customerId,
  productId,
  units,
});
const nightOf = (run: SearchedNight["run"]): SearchedNight => ({
  run,
  floor: { losses: [] },
  plant: PLANT_WITH_TWO_STOPS,
  specialOrders: [{ id: "party", customerName: "Ana", deliveryDate: TUESDAY, items: [] }],
});

describe("the lots of the ingredients in a bread", () => {
  const run = { ...closedRun(TUESDAY), recipes };
  const lots = [
    lotOfIngredient("Y1", "yeast", { [TUESDAY]: 500 }),
    lotOfIngredient("F1", "flour", { [MONDAY]: 9_000, [TUESDAY]: 1_000 }),
    lotOfIngredient("C1", "chicken", { [TUESDAY]: 800 }),
    lotOfIngredient("F2", "flour", { [TUESDAY]: 8_000 }),
    lotOfIngredient("F3", "flour", { [WEDNESDAY]: 9_000 }),
    lotOfIngredient("Y2", "yeast", {}),
  ];

  it("are the ones used on its night, in the order of its recipe that night", () => {
    const codesIn = (productId: string) => lotsInBread(productId, run, lots, catalog).map(({ code }) => code);
    expect(codesIn("roll")).toEqual(["F1", "F2", "Y1"]);
    expect(codesIn("croquette")).toEqual(["F1", "F2", "C1"]);
  });
});

describe("where the lot of an ingredient went", () => {
  const nights = [
    nightOf({ ...closedRun(MONDAY, [line("school", "roll", 200), line("party", "croquette", 30)]), recipes }),
    nightOf({ ...closedRun(TUESDAY), recipes }),
    nightOf({ ...nightOn(WEDNESDAY), stage: "open", orders: ordersFor(ORDERED) }),
  ];
  const flour = lotOfIngredient("F1", "flour", { "2026-07-20": 5_000, [MONDAY]: 7_000, [TUESDAY]: 9_000 });
  const chicken = lotOfIngredient("C1", "chicken", { [MONDAY]: 300, [TUESDAY]: 800 });

  it("tells the nights from the last to the first, with their breads and who received them", () => {
    const [tuesday, monday] = traceLot(flour, nights, catalog);
    expect(tuesday).toEqual({
      productionDate: TUESDAY,
      grams: 9_000,
      isDelivered: true,
      breads: [
        { productId: "roll", units: 600, lots: [{ first: "1108-01", last: "1108-02" }] },
        { productId: "croquette", units: 50, lots: [{ first: "1108", last: "1108" }] },
      ],
      customers: [
        { id: "market", name: undefined, quantities: [line("market", "roll", 400)] },
        { id: "school", name: undefined, quantities: [line("school", "roll", 200), line("school", "croquette", 50)] },
      ],
    });
    expect(monday?.customers.map(({ id, name }) => [id, name])).toEqual([
      ["school", undefined],
      ["party", "Ana"],
    ]);
  });

  it("follows only the breads whose recipe has that ingredient", () => {
    const [tuesday] = traceLot(chicken, nights, catalog);
    expect(tuesday?.breads.map(({ productId }) => productId)).toEqual(["croquette"]);
    expect(tuesday?.customers).toMatchObject([{ id: "school", quantities: [{ productId: "croquette", units: 50 }] }]);
  });

  it("says that the bread of tonight was not delivered, and keeps a night that is no longer on record", () => {
    const tonight = lotOfIngredient("F1", "flour", { "2026-07-20": 5_000, [WEDNESDAY]: 1_000 });
    expect(traceLot(tonight, nights, catalog)).toMatchObject([
      { productionDate: WEDNESDAY, isDelivered: false, customers: [{ id: "market" }, { id: "school" }] },
      { productionDate: "2026-07-20", grams: 5_000, isDelivered: true, breads: [], customers: [] },
    ]);
  });

  it("lists once each customer, the one that received it on more nights first", () => {
    const receivers = receiversOf(traceLot(flour, nights, catalog));
    expect(receivers.map(({ id, name, productionDates }) => [id, name, productionDates])).toEqual([
      ["school", undefined, [TUESDAY, MONDAY]],
      ["market", undefined, [TUESDAY]],
      ["party", "Ana", [MONDAY]],
    ]);
    expect(receivers[0]?.quantities.map(({ productId, units }) => [productId, units])).toEqual([
      ["roll", 200],
      ["croquette", 50],
      ["roll", 200],
    ]);
  });
});
