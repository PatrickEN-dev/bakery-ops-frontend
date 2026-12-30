import { describe, expect, it } from "vitest";
import { createColumnReader, isTotal, normalizeText, unitIn, type ColumnMeaning } from "@/domain/spreadsheet/words";
import { localizationFor } from "./localization";
import { spreadsheetWords } from "./spreadsheet-words";

const read = createColumnReader(spreadsheetWords);

describe("column titles in both languages", () => {
  it.each<[ColumnMeaning, readonly string[]]>([
    ["customer", ["Cliente", "CLIENTE", "Razão social", "Loja", "Cli.", "Customer", "Client name"]],
    ["product", ["Produto", "Tipo de pão", "Descrição", "Item", "Product"]],
    ["ingredient", ["Ingrediente", "Matéria-prima", "Insumos", "Ingredient"]],
    [
      "units",
      ["Quantidade", "Qtd.", "Qtde", "Qtd. pedida", "Quantidade solicitada", "Quantidade (dz)", "Qty", "Planned units"],
    ],
    ["orderOrUnits", ["Pedido", "Order"]],
    ["deliveryDate", ["Data de entrega", "Entrega", "Ship date"]],
    ["anyDate", ["Data", "Dia", "Date"]],
    ["bakeDate", ["Fornada", "Data de produção", "Bake date"]],
    ["balance", ["Estoque", "Saldo atual (kg)", "Contagem", "In stock, kg", "On hand (kg)"]],
    ["salePrice", ["Preço de venda", "Sale price (R$)"]],
    ["price", ["Preço", "Valor", "R$/kg", "Price (BRL)", "Preço por kg", "Preço novo"]],
    ["cost", ["Custo", "Preço de custo", "Cost price"]],
    ["weight", ["Peso", "Peso líquido (kg)", "Gross weight"]],
    ["packs", ["Sacos", "Cases"]],
    ["unit", ["Un", "Unidade de medida", "UOM"]],
    ["supplier", ["Fornecedor", "Supplier"]],
    ["total", ["Total"]],
    [
      "ignored",
      ["Estoque mínimo", "Qtd máxima", "Código", "Nº do pedido", "Data do pedido", "Validade", "Margem", "Obs."],
    ],
    ["personal", ["CPF", "Telefone", "E-mail", "Endereço", "Salário", "Senha", "Phone"]],
  ])("reads the titles of %s without a doubt", (meaning, titles) => {
    expect(titles.map(read)).toEqual(titles.map(() => ({ meaning, isClear: true })));
  });

  it.each([
    "Estoque ideal",
    "Preço concorrente",
    "Quantidade de pessoas",
    "Preço antigo",
    "Quantidade anterior",
    "Competitor price",
    "Units last week",
  ])("has a doubt about %s", (title) => {
    expect(read(title)).toMatchObject({ isClear: false });
  });

  const genderedForms = ["produzid", "vendid", "faturad", "devolvid", "expedid"].map(
    (stem) => [stem, ["o", "a", "os", "as"].map((ending) => stem + ending)] as const,
  );

  it.each<readonly [string, readonly string[]]>([
    ...genderedForms,
    ["entregue", ["entregue", "entregues"]],
    ["perda", ["perda", "perdas"]],
    ["sobra", ["sobra", "sobras"]],
    ["devolução", ["devolução", "devoluções"]],
    ["the English words", ["produced", "sold", "delivered", "dispatched", "shipped", "invoiced", "returned", "unsold"]],
  ])("takes every form of %s for history, never for an order", (_, forms) => {
    const titles = forms.flatMap((form) => [form, `Quantidade ${form}`, `Unidades ${form}`, `Qty ${form}`]);
    expect(titles.filter((title) => read(title).meaning !== "history")).toEqual([]);
  });

  it.each(["en", "pt-BR"])("knows every column title that the site writes in %s", (language) => {
    const { columns } = localizationFor(language).messages.spreadsheets.workbook;
    const { recipeKilograms, ...titles } = columns;
    const readings = Object.values(titles).map((title) => ({ title, ...read(title) }));
    expect(readings.filter(({ meaning, isClear }) => meaning === null || !isClear)).toEqual([]);
    expect(unitIn(recipeKilograms, spreadsheetWords)).toBe("kilogram");
  });
});

describe("the vocabulary", () => {
  const { columns, units, plainTitleWords, weekdays, totals, fillers, shortForms, sameNames } = spreadsheetWords;

  it("is written as a cleaned text, because it is compared with one", () => {
    const all = [columns, units].flatMap((group) => Object.values(group).flat());
    const words = [...all, ...plainTitleWords, ...weekdays.flat(), ...totals, ...fillers, ...sameNames.flat()];
    const shortWords = [...shortForms].flat();
    expect([...words, ...shortWords].filter((word) => normalizeText(word) !== word)).toEqual([]);
  });

  it("gives every column title only one meaning", () => {
    const titles = Object.values(columns).flat();
    expect(titles.filter((title, index) => titles.indexOf(title) !== index)).toEqual([]);
  });

  it("gives every name of a unit and every weekday only one meaning", () => {
    for (const words of [Object.values(units).flat(), weekdays.flat()]) expect(new Set(words).size).toBe(words.length);
    expect(weekdays).toHaveLength(7);
  });

  it("knows total rows in both languages, and not a name that starts with the same word", () => {
    expect(["TOTAL", "Total geral:", "Sub-total", "Grand total"].every((text) => isTotal(text, spreadsheetWords))).toBe(
      true,
    );
    expect(isTotal("Total Flex", spreadsheetWords)).toBe(false);
  });
});
