import { describe, expect, it } from "vitest";
import type { DataTarget } from "@/domain/data-change";
import type { TableReport } from "@/domain/spreadsheet/import-plan";
import type { Question } from "@/domain/spreadsheet/questions";
import type { LeftOut } from "@/domain/spreadsheet/reading";
import { columnLetters } from "@/domain/spreadsheet/sheet";
import { testCatalog } from "@/domain/spreadsheet/test-vocabulary";
import { PAST_SPECIAL_ORDERS } from "@/domain/history";
import type { Language } from "@/i18n/languages";
import { localizationFor } from "@/i18n/localization";
import { describeLeftOut } from "./describe-left-out";
import { describeNotUsed } from "./describe-not-used";
import { describeQuestion } from "./describe-question";

const flour: DataTarget = { kind: "stock", ingredientId: "flour" };
const flourPrice: DataTarget = { kind: "pack-prices", ingredientId: "flour" };
const order: DataTarget = { kind: "orders", customerId: "moon", productId: "roll" };

const readable = (text: string) => text.replaceAll(/[\u2068\u2069]/g, "").replaceAll("\u00a0", " ");

function ask(question: Question, language: Language = "en") {
  const { legend, values, options } = describeQuestion(localizationFor(language), testCatalog, "2027-03-10", question);
  return {
    legend: readable(legend),
    values: values.map(readable),
    options: options.map(({ label }) => readable(label)),
  };
}

describe("a number that can be read in two ways", () => {
  const unclear = (target: DataTarget, values: [number | null, number | null]): Question => ({
    id: "mark",
    type: "decimal-mark",
    title: "Saldo",
    example: "2.510",
    target,
    options: [
      { mark: ",", value: values[0] },
      { mark: ".", value: values[1] },
    ],
  });

  it.each<[Language, DataTarget, [number | null, number | null], string[]]>([
    ["pt-BR", flour, [12_000_000, 12_000], ["12.000,00 kg", "12,00 kg"]],
    ["en", flour, [12_000_000, 12_000], ["12,000.00 kg", "12.00 kg"]],
    ["en", flourPrice, [150_000, 150], ["R$1,500.00", "R$1.50"]],
    ["en", order, [42_000, 42], ["42,000 units", "42 units"]],
    ["en", order, [50_200, null], ["50,200 units", "2.51"]],
  ])("is shown in %s with the unit it would have for %o", (language, target, values, options) => {
    expect(ask(unclear(target, values), language).options).toEqual(options);
  });

  it("names the column, the item and the text of the file", () => {
    expect(ask(unclear(flour, [1, 2])).legend).toBe("The column “Saldo” has 2.510 for Wheat flour. How much is that?");
  });
});

describe("a sheet that needs an explanation", () => {
  type MeaningQuestion = Extract<Question, { type: "meaning" }>;
  const meaning = (options: MeaningQuestion["options"]): MeaningQuestion => ({
    id: "meaning",
    type: "meaning",
    sheetName: "Pedidos",
    reason: "unclear-columns",
    quoted: [],
    options,
  });
  const orders = { kind: "orders", unit: null, title: "Quantity" } as const;

  it("names the columns by their letters only when their titles are the same", () => {
    const same = [
      { ...orders, id: "a", letters: "C" },
      { ...orders, id: "b", letters: "E" },
    ];
    expect(ask(meaning(same)).options).toEqual([
      "Orders for the night of March 10, column C",
      "Orders for the night of March 10, column E",
      "Leave it out",
    ]);
    const other = [...same.slice(0, 1), { ...orders, id: "b", title: "Order", letters: "E" }];
    expect(ask(meaning(other), "pt-BR").options).toEqual([
      "Pedidos da noite de 10 de março, coluna “Quantity”",
      "Pedidos da noite de 10 de março, coluna “Order”",
      "Deixar de fora",
    ]);
  });

  it("asks what the numbers count when the title has a unit", () => {
    const inUnits = (["dozen", "count"] as const).map((unit) => ({
      ...orders,
      id: unit,
      unit,
      title: "",
      letters: "",
    }));
    expect(ask(meaning(inUnits)).options.slice(0, 2)).toEqual([
      "Orders for the night of March 10, in dozens",
      "Orders for the night of March 10, in units",
    ]);
    expect(ask(meaning(inUnits), "pt-BR").options.slice(0, 2)).toEqual([
      "Pedidos da noite de 10 de março, em dúzias",
      "Pedidos da noite de 10 de março, em unidades",
    ]);
  });

  it("quotes the text of the file that names something else", () => {
    const about = (...quoted: string[]): Question => ({ ...meaning([]), reason: "other-subject", quoted });
    expect(ask(about("Vendas médias da semana")).legend).toBe(
      "“Pedidos” says “Vendas médias da semana”. What is in it?",
    );
    expect(ask(about("Vendas médias da semana"), "pt-BR").legend).toBe(
      "“Pedidos” traz “Vendas médias da semana”. O que há nela?",
    );
    expect(ask(about("Pedidos")).legend).toBe("What is in “Pedidos”?");
    expect(ask(about("a", "b", "c", "d", "e", "f", "g")).legend).toBe(
      "“Pedidos” says “a”, “b”, “c”, “d”, “e” and 2 more. What is in it?",
    );
  });

  it.each<[Language, "orders" | "plan" | "stock", string[], string]>([
    [
      "en",
      "orders",
      ["12/03/2027"],
      "“Pedidos” says “12/03/2027”. Are these orders for the night of Wednesday, March 10?",
    ],
    [
      "en",
      "orders",
      ["10/03/2027", "2027-03-12"],
      "“Pedidos” says “10/03/2027” and March 12. Are these orders for the night of Wednesday, March 10?",
    ],
    ["en", "orders", ["2027-03-12"], "“Pedidos” says March 12. Are these orders for the night of Wednesday, March 10?"],
    [
      "pt-BR",
      "orders",
      ["12/03/2027"],
      "“Pedidos” traz “12/03/2027”. Estes pedidos são da noite de quarta-feira, 10 de março?",
    ],
    ["en", "orders", ["Pedidos"], "Are the orders of “Pedidos” for the night of Wednesday, March 10?"],
    ["pt-BR", "orders", ["Pedidos"], "Os pedidos de “Pedidos” são da noite de quarta-feira, 10 de março?"],
    ["en", "plan", ["Next week"], "“Pedidos” says “Next week”. Is this the plan for the coming days?"],
    ["pt-BR", "plan", ["22/03/2027"], "“Pedidos” traz “22/03/2027”. Este é o plano dos próximos dias?"],
    ["en", "plan", ["Pedidos"], "Is “Pedidos” the plan for the coming days?"],
    ["pt-BR", "plan", ["Pedidos"], "“Pedidos” é o plano dos próximos dias?"],
    ["en", "stock", ["05/01/2027"], "“Pedidos” says “05/01/2027”. Is this the stock you have now?"],
    ["pt-BR", "stock", ["05/01/2027"], "“Pedidos” traz “05/01/2027”. Este é o estoque que você tem agora?"],
    ["en", "stock", ["Pedidos"], "Is “Pedidos” the stock you have now?"],
    ["pt-BR", "stock", ["Pedidos"], "“Pedidos” é o estoque que você tem agora?"],
  ])("quotes the date of the file in %s for %s: %s", (language, kind, stated, legend) => {
    const question: Question = { id: "day", type: "stated-day", kind, sheetName: "Pedidos", stated };
    expect(ask(question, language).legend).toBe(legend);
  });

  it("lists the names that are not registered and asks whose products are below them", () => {
    const question = (names: string[]): Question => ({ id: "one", type: "one-customer", customerId: "moon", names });
    expect(ask(question(["Confeitaria"]))).toEqual({
      legend: "This name is not registered. Are the products below it for Moon Market?",
      values: ["“Confeitaria”"],
      options: ["Yes", "No"],
    });
    expect(ask(question(["Confeitaria", "Lanches"]), "pt-BR")).toMatchObject({
      legend: "Estes nomes não estão no cadastro. Os produtos abaixo deles são de Moon Market?",
      values: ["“Confeitaria”", "“Lanches”"],
    });
  });

  it("names the columns that have numbers and no title", () => {
    const question = (letters: string[]): Question => ({
      id: "untitled",
      type: "untitled-columns",
      sheetName: "Pedidos",
      letters,
    });
    expect(ask(question(["C"])).legend).toBe(
      "Column C of “Pedidos” has numbers but no title. Import the sheet without them?",
    );
    expect(ask(question(["C", "E"]), "pt-BR").legend).toBe(
      "As colunas C e E de “Pedidos” têm números, mas não têm título. Importar sem eles?",
    );
  });
});

describe("values that need a confirmation", () => {
  const compared = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ target: flourPrice, before: 100, after: 1_000 + index }));

  it("lists the first five and counts the others", () => {
    expect(ask({ id: "values", type: "unusual-values", sheetName: "Preços", values: compared(7) })).toEqual({
      legend: "7 numbers in “Preços” are very different from the current ones. Are they right?",
      values: [
        "Wheat flour: from R$1.00 to R$10.00",
        "Wheat flour: from R$1.00 to R$10.01",
        "Wheat flour: from R$1.00 to R$10.02",
        "Wheat flour: from R$1.00 to R$10.03",
        "Wheat flour: from R$1.00 to R$10.04",
        "and 2 more",
      ],
      options: ["Yes", "No"],
    });
  });

  it("lists the older values that a yes would bring back", () => {
    const values = [{ target: order, before: 2_000, after: 1_900 }];
    expect(ask({ id: "older-values", type: "older-values", values }, "pt-BR")).toMatchObject({
      legend: "1 valor mudou aqui depois que você baixou este arquivo. Voltar ao valor do arquivo?",
      values: ["Moon, French roll: de 2.000 para 1.900"],
    });
  });

  it("puts a single strange value in the question itself", () => {
    const value = { target: flour, before: 1_730_900, after: 1_730 };
    expect(ask({ id: "value", type: "unusual-value", value })).toMatchObject({
      legend: "Wheat flour goes from 1,730.90 kg to 1.73 kg. Is that right?",
      values: [],
    });
  });
});

describe("what stayed out", () => {
  const lines = (leftOut: LeftOut[], language: Language = "en") =>
    describeLeftOut(localizationFor(language), testCatalog, leftOut).map(readable);
  const unknown = (row: number, detail: string): LeftOut => ({
    reason: "unknown-name",
    sheetName: "Pedidos",
    row,
    detail,
  });

  it("names the item and the value, in the unit of the site", () => {
    const place = { sheetName: "Preços", row: 2 };
    const refused: LeftOut = { ...place, reason: "refused-value", target: flourPrice, value: 905_000 };
    expect(lines([refused], "pt-BR")).toEqual(["“Preços”, linha 2: Wheat flour (R$ 9.050,00)"]);
  });

  it("names the customer, the product and the day of a sale, also when it was a special order", () => {
    const place = { sheetName: "Vendas", row: 2, reason: "already-answered" as const, value: 90 };
    const sale = { kind: "sales" as const, deliveryDate: "2027-03-09", customerId: "moon", productId: "roll" };
    expect(lines([{ ...place, target: sale }])).toEqual(["“Vendas”, row 2: Moon, French roll, Tue, Mar 9 (90)"]);
    expect(lines([{ ...place, target: { ...sale, customerId: PAST_SPECIAL_ORDERS } }], "pt-BR")).toEqual([
      "“Vendas”, linha 2: Encomendas, French roll, ter., 9 de mar. (90)",
    ]);
  });

  it("shows the first rows and texts of each sheet and counts the others", () => {
    const names = Array.from({ length: 12 }, (_, index) => unknown(index + 2, `Broa ${index % 7}`));
    expect(lines([...names, { ...unknown(3, "Sonho"), sheetName: "Outra" }])).toEqual([
      "“Pedidos”, rows 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 and 2 more: Broa 0; Broa 1; Broa 2; Broa 3; Broa 4 and 2 more",
      "“Outra”, row 3: Sonho",
    ]);
  });

  it("gives only the row when there is no text to show", () => {
    expect(lines([{ ...unknown(3, ""), reason: "missing-name" }])).toEqual(["“Pedidos”, row 3"]);
  });
});

describe("sheets and columns that were not used", () => {
  const notes = (tables: TableReport[], hiddenCount = 0, language: Language = "en") =>
    describeNotUsed(localizationFor(language), { tables, hiddenCount }).map(readable);
  const orders = (unusedColumns: string[]): TableReport => ({
    sheetName: "Pedidos",
    status: "recognized",
    kind: "orders",
    score: { points: 100, knownNames: 2, names: 2 },
    unusedColumns: unusedColumns.map((title, index) => ({ title, letters: columnLetters(index) })),
  });
  const exported: TableReport[] = [
    { sheetName: "Receitas", status: "export-only", kind: "recipes" },
    { sheetName: "Vendas", status: "export-only", kind: "history" },
    { sheetName: "Perdas", status: "export-only", kind: "history" },
  ];

  it("are explained in plain words", () => {
    expect(notes([orders(["Código", "Obs."]), ...exported], 1)).toEqual([
      "Columns not used in “Pedidos”: Código, Obs.",
      "“Receitas” was not used: recipes are not imported. You can change them in Recipes and prices.",
      "“Vendas” and “Perdas” were not used: from the past, only the sales still missing are taken, with the delivery date, customer, product, and units sold.",
      "1 hidden or filtered row or column was not read.",
    ]);
    expect(notes(exported, 0, "pt-BR")).toEqual([
      "“Receitas” não foi usada: receitas não são importadas. Você muda em Receitas e preços.",
      "“Vendas” e “Perdas” não foram usadas: do histórico só entram as vendas que faltam, com entrega, cliente, produto e vendido.",
    ]);
  });

  it("are named by their letter when they have no title", () => {
    expect(notes([orders(["Código", ""])])).toEqual(["Columns not used in “Pedidos”: Código, B (no title)"]);
    expect(notes([orders([""])], 0, "pt-BR")).toEqual(["Colunas não usadas em “Pedidos”: A (sem título)"]);
  });

  it("are counted when there are many", () => {
    const titles = Array.from({ length: 10 }, (_, index) => `C${index}`);
    expect(notes([orders(titles)])).toEqual([
      "Columns not used in “Pedidos”: C0, C1, C2, C3, C4, C5, C6, C7 and 2 more",
    ]);
  });

  it("say nothing when everything was used or still waits for an answer", () => {
    expect(notes([orders([]), { sheetName: "Outra", status: "unsure" }])).toEqual([]);
  });
});
