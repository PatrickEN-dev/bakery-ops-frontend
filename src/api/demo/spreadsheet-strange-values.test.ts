import { describe, expect, it } from "vitest";
import { newValues, planFor, summaryOf, type GivenAnswers } from "./test-bakery";

const ORDERS = "Entrega;Cliente;Produto;Quantidade";
const order = (units: string, customer = "Arco do Vale", product = "Pão francês") =>
  `11/03;${customer};${product};${units}`;
const lines = (...rows: string[]) => rows.join("\n");

async function read(text: string, answers?: GivenAnswers) {
  const plan = await planFor(text, { answers });
  const { changes, leftOut } = summaryOf(plan);
  return { questions: plan.questions.map(({ id }) => id), changes, leftOut };
}

describe("one value that is far from the one in the site", () => {
  it.each<[string, string, string]>([
    ["a stock 1,000 times smaller", "Ingrediente;Saldo kg\nFarinha de trigo;1,73", "value/stock/wheat-flour"],
    ["an order 10 times larger", lines(ORDERS, order("19000")), "value/orders/arco/french-roll"],
    ["a plan 10 times larger", "Dia;Produto;Previsão\n12/03/2027;Ciabatta;2640", "value/plan/2027-03-12/ciabatta"],
    ["a price 3 times larger", "Ingrediente;Preço da embalagem\nSal;120,00", "value/pack-prices/salt"],
    ["a price 3 times smaller", "Produto;Preço de venda\nCiabatta;0,31", "value/sale-prices/ciabatta"],
  ])("%s waits for an answer of its own", async (_, text, id) => {
    expect(await read(text)).toEqual({ questions: [id], changes: {}, leftOut: [] });
    const accepted = await read(text, { [id]: "yes" });
    expect(Object.keys(accepted.changes)).toEqual([id.replace("value/", "")]);
    expect(await read(text, { [id]: "no" })).toEqual({ questions: [id], changes: {}, leftOut: ["refused-value 2"] });
  });

  it.each<[string, string]>([
    ["a stock 9 times smaller", "Ingrediente;Saldo kg\nFarinha de trigo;193"],
    ["an order 9 times larger", lines(ORDERS, order("17100"))],
    ["a first order", lines(ORDERS, order("5000", "Arco do Vale", "Ciabatta"))],
    ["an order of zero", lines(ORDERS, order("0"))],
    ["a stock of zero", "Ingrediente;Saldo kg\nFarinha de trigo;0"],
    ["a day without a bread", "Dia;Produto;Previsão\n12/03/2027;Ciabatta;0"],
    ["a price a little over twice as high", "Ingrediente;Preço da embalagem\nSal;110,00"],
  ])("%s goes through without a question", async (_, text) => {
    const { questions, changes } = await read(text);
    expect(questions).toEqual([]);
    expect(Object.keys(changes)).toHaveLength(1);
  });

  it("does not hold the other values of the table", async () => {
    const text = lines(ORDERS, order("19000"), order("950", "Lua de Quintal"), order("310", "Campo Sereno"));
    expect(await read(text)).toEqual({
      questions: ["value/orders/arco/french-roll"],
      changes: { "orders/lua/french-roll": 950, "orders/campo/french-roll": 310 },
      leftOut: [],
    });
  });

  it("asks about each strange value separately", async () => {
    const prices = lines(
      "Ingrediente;Preço da embalagem",
      "Sal;400,00",
      "Farinha de trigo;8,75",
      "Açúcar;82,00",
      "Polvilho azedo;178,00",
      "Margarina;212,00",
    );
    const ids = ["value/pack-prices/wheat-flour", "value/pack-prices/salt"];
    expect((await read(prices)).questions.toSorted()).toEqual(ids.toSorted());
    const { changes, leftOut } = await read(prices, {
      "value/pack-prices/salt": "yes",
      "value/pack-prices/wheat-flour": "no",
    });
    expect(changes).toMatchObject({ "pack-prices/salt": 40_000, "pack-prices/sugar": 8_200 });
    expect(changes).not.toHaveProperty("pack-prices/wheat-flour");
    expect(leftOut).toEqual(["refused-value 3"]);
  });
});

describe("a table where most values are far from the site", () => {
  const text = lines(
    "Produto;Preço de venda",
    "Pão francês;5,80",
    "Pão doce;7,80",
    "Ciabatta;9,50",
    "Pão de forma;6,10",
    "Pão de queijo;0,00",
  );

  it("is one question that lists only the strange values, the farthest first, and holds only them", async () => {
    const plan = await planFor(lines(text, "Pão brioche;5,00"));
    expect(plan.questions).toMatchObject([
      {
        id: "values/file/1/0",
        type: "unusual-values",
        values: [
          { target: { productId: "french-roll" }, before: 58, after: 580 },
          { target: { productId: "sweet-bun" }, before: 78, after: 780 },
          { target: { productId: "ciabatta" }, before: 95, after: 950 },
          { target: { productId: "brioche-bun" }, before: 165, after: 500 },
        ],
      },
    ]);
    expect(newValues(plan)).toEqual({ "sale-prices/white-loaf": 610 });
    expect(summaryOf(plan).leftOut).toEqual(["out-of-range 6"]);
  });

  it("applies the strange values after a yes, without asking about each one again", async () => {
    const answers = { "values/file/1/0": "yes" };
    expect(await read(text, answers)).toEqual({
      questions: ["values/file/1/0"],
      changes: {
        "sale-prices/french-roll": 580,
        "sale-prices/sweet-bun": 780,
        "sale-prices/ciabatta": 950,
        "sale-prices/white-loaf": 610,
      },
      leftOut: ["out-of-range 6"],
    });
  });

  it("lists the strange values among what stayed out after a no", async () => {
    const plan = await planFor(text, { answers: { "values/file/1/0": "no" } });
    expect(newValues(plan)).toEqual({ "sale-prices/white-loaf": 610 });
    expect(plan.leftOut.filter(({ reason }) => reason === "refused-value")).toMatchObject([
      { row: 2, target: { kind: "sale-prices", productId: "french-roll" }, value: 580 },
      { row: 3, target: { kind: "sale-prices", productId: "sweet-bun" }, value: 780 },
      { row: 4, target: { kind: "sale-prices", productId: "ciabatta" }, value: 950 },
    ]);
  });

  it("needs at least three compared values, and a zero is not compared", async () => {
    const two = lines(ORDERS, order("6000"), order("0", "Lua de Quintal"), order("1000", "Campo Sereno"));
    expect((await read(two)).questions).toEqual([]);
    const three = lines(two, order("400", "Farol de Papel"));
    expect((await read(three)).questions).toEqual(["values/file/1/0"]);
  });
});

describe("a number that can be read in two ways", () => {
  it("shows what each reading would store, for the item it was found in", async () => {
    const { questions } = await planFor("Ingrediente;Saldo kg\nFarinha de trigo;12.000");
    expect(questions).toMatchObject([
      {
        type: "decimal-mark",
        title: "Saldo kg",
        example: "12.000",
        target: { kind: "stock", ingredientId: "wheat-flour" },
        options: [
          { mark: ",", value: 12_000_000 },
          { mark: ".", value: 12_000 },
        ],
      },
    ]);
  });

  it("says which reading gives no whole number of units", async () => {
    const { questions } = await planFor("Entrega;Cliente;Produto;Peso kg\n11/03;Arco do Vale;Pão francês;2.510");
    expect(questions).toMatchObject([{ options: [{ value: 50_200 }, { value: null }] }]);
  });

  it("is not asked about an item that the site does not have", async () => {
    expect(await read("Ingrediente;Saldo kg\nFeijão;12.000\nSal;52\nMargarina;98")).toEqual(
      expect.objectContaining({
        questions: [],
        leftOut: ["unknown-name 2"],
      }),
    );
  });
});

describe("orders that are not of this bake", () => {
  it("are listed one by one with the reason, and not forgotten", async () => {
    const text = "Cliente;Produto;Quantidade\nArco do Vale;Pão francês;1850";
    const plan = await planFor(text, { answers: { "which-bake": "no" } });
    expect(summaryOf(plan)).toEqual(
      expect.objectContaining({ changes: {}, questions: ["which-bake"], leftOut: ["other-bake 2"] }),
    );
  });
});
