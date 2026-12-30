import { describe, expect, it } from "vitest";
import type { DataTarget } from "@/domain/data-change";
import type { TableReport } from "@/domain/spreadsheet/import-plan";
import type { Question } from "@/domain/spreadsheet/questions";
import type { LeftOut } from "@/domain/spreadsheet/reading";
import { testCatalog } from "@/domain/spreadsheet/test-vocabulary";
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

describe("values that need a confirmation", () => {
  const compared = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ target: flourPrice, before: 100, after: 1_000 + index }));

  it("lists the first five and counts the others", () => {
    expect(ask({ id: "values", type: "unusual-values", sheetName: "Preços", values: compared(7) })).toEqual({
      legend: "7 numbers in “Preços” are very different from the ones on the site. Are they right?",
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
      legend: "1 valor mudou no site depois que você baixou este arquivo. Voltar ao valor do arquivo?",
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
    unusedColumns,
  });
  const exported: TableReport[] = [
    { sheetName: "Receitas", status: "export-only", kind: "recipes" },
    { sheetName: "Vendas", status: "export-only", kind: "history" },
    { sheetName: "Perdas", status: "export-only", kind: "history" },
  ];

  it("are explained in plain words", () => {
    expect(notes([orders(["Código", "Obs."]), ...exported], 1)).toEqual([
      "Columns not used in “Pedidos”: Código, Obs.",
      "“Receitas” was not used: the site does not import recipes. You can change their prices on the Recipes screen.",
      "“Vendas” and “Perdas” were not used: the site does not import past production, sales, or stock movements.",
      "1 hidden or filtered row or column was not read.",
    ]);
    expect(notes(exported, 0, "pt-BR")).toEqual([
      "“Receitas” não foi usada: o site não importa receitas. Os preços delas você muda na tela Receitas.",
      "“Vendas” e “Perdas” não foram usadas: o site não importa o histórico de produção, vendas e estoque.",
    ]);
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
