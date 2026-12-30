import { describe, expect, it } from "vitest";
import { newValues, planFor, SATURDAY_BAKE, summaryOf, type ImportOptions } from "./test-bakery";

type Outcome = { changes?: Record<string, number>; leftOut?: string[]; tables?: string[]; asksNext?: string[] };
type QuestionCase = {
  about: string;
  text: string;
  id: string;
  type: string;
  before?: Outcome;
  answers: Record<string, Outcome>;
};

const cases: QuestionCase[] = [
  {
    about: "the bake of orders without a date",
    text: "Cliente;Produto;Quantidade\nArco do Vale;Pão francês;1850\nLua de Quintal;Pão francês;920",
    id: "which-bake",
    type: "which-bake",
    answers: {
      yes: { changes: { "orders/arco/french-roll": 1_850, "orders/lua/french-roll": 920 } },
      no: { leftOut: ["other-bake 2", "other-bake 3"] },
    },
  },
  {
    about: "a quantity of ingredients",
    text: "Ingrediente;Quantidade\nFarinha de trigo;60\nSal;2",
    id: "meaning/file/1/0",
    type: "meaning",
    before: { tables: ["unsure"] },
    answers: {
      "stock/kilogram/1": {
        asksNext: ["value/stock/wheat-flour", "value/stock/salt"],
        tables: ["recognized stock"],
      },
      "stock/pack/1": {
        changes: { "stock/wheat-flour": 1_500_000, "stock/salt": 50_000 },
        tables: ["recognized stock"],
      },
      none: { tables: ["refused"] },
      "stock/pack/7": { tables: ["unsure"] },
    },
  },
  {
    about: "which of two prices is right",
    text: "Produto;Preço antigo;Preço novo\nPão francês;0,55;0,62",
    id: "meaning/file/1/0",
    type: "meaning",
    before: { tables: ["unsure"] },
    answers: {
      "sale-prices/1": { changes: { "sale-prices/french-roll": 55 }, tables: ["recognized sale-prices"] },
      "sale-prices/2": { changes: { "sale-prices/french-roll": 62 }, tables: ["recognized sale-prices"] },
      none: { tables: ["refused"] },
    },
  },
  {
    about: "a table with few known names",
    text: "Produto;Unidade;Estoque\nArroz;kg;30\nFeijão;kg;22\nSal;kg;40\nMacarrão;kg;18",
    id: "meaning/file/1/0",
    type: "meaning",
    before: { tables: ["unsure"] },
    answers: {
      "stock/2": {
        changes: { "stock/salt": 40_000 },
        leftOut: ["unknown-name 2", "unknown-name 3", "unknown-name 5"],
        tables: ["recognized stock"],
      },
      none: { tables: ["refused"] },
    },
  },
  {
    about: "a stock count of another day",
    text: "Contagem de 05/02/2027\nIngrediente;Saldo kg\nSal;40",
    id: "meaning/file/2/0",
    type: "meaning",
    before: { tables: ["unsure"] },
    answers: {
      "stock/1": { changes: { "stock/salt": 40_000 }, tables: ["recognized stock"] },
      none: { tables: ["refused"] },
    },
  },
  {
    about: "a customer written in another way",
    text: "Entrega;Cliente;Produto;Quantidade\n11/03;Hosp. Campo Serreno;Pão francês;410\n11/03;Arco do Vale;Pão francês;1850",
    id: "name/customer/hosp campo serreno",
    type: "same-name",
    before: { changes: { "orders/arco/french-roll": 1_850 } },
    answers: {
      yes: { changes: { "orders/campo/french-roll": 410, "orders/arco/french-roll": 1_850 } },
      no: { changes: { "orders/arco/french-roll": 1_850 }, leftOut: ["refused-name 2"] },
    },
  },
  {
    about: "a point that can be a thousand or a decimal",
    text: "Ingrediente;Saldo kg\nFarinha de trigo;1.500\nSal;40",
    id: "mark/file/1/0/1",
    type: "decimal-mark",
    before: { changes: { "stock/salt": 40_000 } },
    answers: {
      ",": { changes: { "stock/wheat-flour": 1_500_000, "stock/salt": 40_000 } },
      ".": { changes: { "stock/salt": 40_000 }, asksNext: ["value/stock/wheat-flour"] },
    },
  },
  {
    about: "a date with the month or the day first",
    text: "Ship date,Account,Item,Qty\n03/11/2027,Arco do Vale,French roll,1850\n03/11/2027,Lua de Quintal,French roll,920",
    id: "dates/file/1/0",
    type: "date-order",
    answers: {
      monthFirst: { changes: { "orders/arco/french-roll": 1_850, "orders/lua/french-roll": 920 } },
      dayFirst: { leftOut: ["other-bake 2", "other-bake 3"] },
    },
  },
  {
    about: "a table whose numbers are far from the site",
    text: "Produto;Preço de venda\nPão francês;6,00\nPão doce;8,00\nCiabatta;10,00",
    id: "values/file/1/0",
    type: "unusual-values",
    answers: {
      yes: { changes: { "sale-prices/french-roll": 600, "sale-prices/sweet-bun": 800, "sale-prices/ciabatta": 1_000 } },
      no: { leftOut: ["refused-value 2", "refused-value 3", "refused-value 4"] },
    },
  },
  {
    about: "one price far from the site",
    text: "Ingrediente;Preço da embalagem\nSal;410,00\nFarinha de trigo;91,00\nAçúcar;82,00",
    id: "value/pack-prices/salt",
    type: "unusual-value",
    before: { changes: { "pack-prices/wheat-flour": 9_100, "pack-prices/sugar": 8_200 } },
    answers: {
      yes: { changes: { "pack-prices/wheat-flour": 9_100, "pack-prices/sugar": 8_200, "pack-prices/salt": 41_000 } },
      no: {
        changes: { "pack-prices/wheat-flour": 9_100, "pack-prices/sugar": 8_200 },
        leftOut: ["refused-value 2"],
      },
    },
  },
];

async function check(text: string, { changes = {}, leftOut = [], tables }: Outcome, options?: ImportOptions) {
  const plan = await planFor(text, options);
  const summary = summaryOf(plan);
  expect(summary).toMatchObject({ leftOut, ...(tables && { tables }) });
  expect(summary.changes).toEqual(changes);
  return plan.questions.map(({ id, type }) => [id, type]);
}

const strangeValue = (id: string) => [id, "unusual-value"];

describe("every question", () => {
  it.each(cases)("leaves $about out until it is answered", async ({ text, id, type, before = {} }) => {
    expect(await check(text, before)).toEqual([[id, type]]);
  });

  const answered = cases.flatMap(({ answers, ...question }) =>
    Object.entries(answers).map(([answer, outcome]) => ({ ...question, answer, outcome })),
  );

  it.each(answered)("$about, answered with $answer", async ({ text, id, type, answer, outcome }) => {
    const next = (outcome.asksNext ?? []).map(strangeValue);
    expect(await check(text, outcome, { answers: { [id]: answer } })).toEqual([[id, type], ...next]);
  });
});

describe("several questions in one file", () => {
  const twoTables =
    "Cliente;Produto;Quantidade\nArco do Vale;Pão francês integral;200\nArco do Vale;Pão francês;1850\n\nCliente;Ciabatta;Pão doce\nTrilho Manso;130;30";

  it("asks once for the bake of all the tables without a date, before the other questions", async () => {
    const plan = await planFor(twoTables);
    expect(plan.questions.map(({ type }) => type)).toEqual(["which-bake", "same-name"]);
    expect(plan.changes).toEqual([]);
    expect(newValues(await planFor(twoTables, { answers: { "which-bake": "yes" } }))).toEqual({
      "orders/arco/french-roll": 1_850,
      "orders/trilho/ciabatta": 130,
      "orders/trilho/sweet-bun": 30,
    });
  });

  it("keeps every question in its place after an answer", async () => {
    const text =
      "Entrega;Cliente;Produto;Quantidade\n11/03;Hosp. Campo Serreno;Pão francês;410\n11/03;Arco do Vale;Pão doce com creme;80\n11/03;Merc. Lua do Quintal Norte;Pão francês;920";
    const ids = async (options?: ImportOptions) => (await planFor(text, options)).questions.map(({ id }) => id);
    const before = await ids();
    expect(before).toHaveLength(3);
    for (const id of before) {
      expect(await ids({ answers: { [id]: "yes" } })).toEqual(before);
      expect(await ids({ answers: { [id]: "no" } })).toEqual(before);
    }
  });

  it("asks about a name once, however many rows have it", async () => {
    const text =
      "Entrega;Cliente;Produto;Quantidade\n11/03;Hosp. Campo Serreno;Pão francês;410\n11/03;HOSP. CAMPO SERRENO;Pão doce;160";
    expect((await planFor(text)).questions).toHaveLength(1);
    expect(newValues(await planFor(text, { answers: { "name/customer/hosp campo serreno": "yes" } }))).toEqual({
      "orders/campo/french-roll": 410,
      "orders/campo/sweet-bun": 160,
    });
  });

  it("never adds up two stores that are both said to be the same customer", async () => {
    const text =
      "Entrega;Cliente;Produto;Quantidade\n11/03;Arco do Vale - Loja 1;Pão francês;1000\n11/03;Arco do Vale - Loja 2;Pão francês;500";
    const answers = { "name/customer/arco do vale loja 1": "yes", "name/customer/arco do vale loja 2": "yes" };
    expect(summaryOf(await planFor(text, { answers }))).toEqual(
      expect.objectContaining({
        changes: {},
        leftOut: ["conflict 2", "conflict 3"],
      }),
    );
  });

  it("asks for the whole bake when the table is dated with a Saturday that has two deliveries", async () => {
    const text = "Data;Cliente;Produto;Quantidade\n13/03/2027;Arco do Vale;Pão francês;3500";
    const plan = await planFor(text, { bake: SATURDAY_BAKE, answers: { "which-bake": "yes" } });
    expect(summaryOf(plan)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 3_500 },
        questions: ["which-bake"],
      }),
    );
  });
});
