import { describe, expect, it } from "vitest";
import type { Language } from "@/i18n/languages";
import { newValues, planWith, sheetsIn, untouchedSource, WEDNESDAY_BAKE } from "./test-bakery";

type Row = readonly string[];

type TableText = {
  right: Row;
  wrongDays: readonly string[];
  title: Row;
  amountTitle: string | null;
  rows: readonly Row[];
};

type Words = {
  tables: Record<string, TableText>;
  sheet: string;
  otherWeeks: readonly string[];
  otherPeriods: readonly string[];
  otherCustomers: readonly string[];
  past: readonly string[];
  neutral: readonly string[];
  printed: readonly string[];
  beside: readonly string[];
  note: (day: string) => string;
};

const portuguese: Words = {
  sheet: "Planilha1",
  tables: {
    "orders in a list": {
      right: ["Entrega 11/03/2027"],
      wrongDays: ["Entrega 12/03/2027", "Entrega: sexta-feira", "Semana de 15/03/2027"],
      title: ["Cliente", "Produto", "Quantidade", "Obs"],
      amountTitle: "Quantidade",
      rows: [
        ["Arco do Vale", "Pão francês", "1700", ""],
        ["Lua de Quintal", "Pão francês", "800", ""],
      ],
    },
    "orders across": {
      right: ["Entrega 11/03/2027"],
      wrongDays: [
        "Entrega 12/03/2027",
        "Entrega 10/03/2027",
        "Entregas de 12 de março",
        "Semana 22/03/2027 a 27/03/2027",
      ],
      title: ["Cliente", "Pão francês", "Ciabatta"],
      amountTitle: null,
      rows: [
        ["Arco do Vale", "1700", "20"],
        ["Lua de Quintal", "800", "30"],
      ],
    },
    "the form of a customer": {
      right: ["Cliente: Arco do Vale", "Entrega 11/03/2027"],
      wrongDays: ["Entrega 12/03/2027", "Entrega 11/03/2027 a 09/03/2027", "Entrega dia 12"],
      title: ["Produto", "Quantidade", "Obs"],
      amountTitle: "Quantidade",
      rows: [
        ["Pão francês", "1700", ""],
        ["Ciabatta", "20", ""],
      ],
    },
    "orders by weekday": {
      right: ["Semana 08/03/2027 a 13/03/2027"],
      wrongDays: ["Semana 15/03/2027 a 20/03/2027", "Semana de 15/03/2027", "Semana 11 - 15/03 a 20/03"],
      title: ["Cliente", "Produto", "qua", "qui", "sex"],
      amountTitle: null,
      rows: [
        ["Arco do Vale", "Pão francês", "850", "1700", "1600"],
        ["Lua de Quintal", "Pão francês", "850", "800", "900"],
      ],
    },
    "the plan of the week": {
      right: ["Semana 08/03/2027 a 13/03/2027"],
      wrongDays: ["Semana 22/03/2027 a 27/03/2027", "Semana de 22/03/2027", "Semana até 27/03/2027"],
      title: ["Produto", "sex", "sáb"],
      amountTitle: null,
      rows: [
        ["Pão francês", "4100", "3950"],
        ["Ciabatta", "270", "300"],
      ],
    },
    "the stock": {
      right: ["Contagem 10/03/2027"],
      wrongDays: ["Contagem 05/01/2027", "Contagem de 28/02", "Contagem de 5 de janeiro"],
      title: ["Ingrediente", "Saldo (kg)"],
      amountTitle: "Saldo (kg)",
      rows: [
        ["Farinha de trigo", "1700"],
        ["Sal", "50"],
      ],
    },
  },
  otherWeeks: ["Próxima semana", "Números do mês passado", "Plano de Natal"],
  otherPeriods: ["Média das últimas 4 semanas", "Fechamento de fevereiro"],
  otherCustomers: ["Farol de Papel", "Pedido Farol de Papel", "Farol de Papel e Trilho Manso"],
  past: ["Vendas médias da semana", "Sobras", "Pedidos cancelados"],
  neutral: [
    "Padaria Pé de Moleque",
    "Rota 2",
    "Telefone: 2055-0100",
    "Responsável: Marco",
    "Março",
    "Semana 10/2027",
    "Folha 1/2",
  ],
  printed: ["Impresso em 10/03/2027", "Emitido em 05/03/2027", "Pagamento até 31/03/2027", "Rev. 09/03/2027"],
  beside: ["Responsável:", "João", "Turno", "noite", "Conferido por Ana"],
  note: (day) => `Obs: ${day}`,
};

const english: Words = {
  sheet: "Sheet1",
  tables: {
    "orders in a list": {
      right: ["Delivery 2027-03-11"],
      wrongDays: ["Delivery 2027-03-12", "Delivery: Friday", "Week of 2027-03-15"],
      title: ["Customer", "Product", "Quantity", "Notes"],
      amountTitle: "Quantity",
      rows: [
        ["Arco do Vale", "French roll", "1700", ""],
        ["Lua de Quintal", "French roll", "800", ""],
      ],
    },
    "orders across": {
      right: ["Delivery 2027-03-11"],
      wrongDays: [
        "Delivery 2027-03-12",
        "Delivery 2027-03-10",
        "Deliveries of March 12",
        "Week 2027-03-22 to 2027-03-27",
      ],
      title: ["Customer", "French roll", "Ciabatta"],
      amountTitle: null,
      rows: [
        ["Arco do Vale", "1700", "20"],
        ["Lua de Quintal", "800", "30"],
      ],
    },
    "the form of a customer": {
      right: ["Customer: Arco do Vale", "Delivery 2027-03-11"],
      wrongDays: ["Delivery 2027-03-12", "Delivery 2027-03-04", "Delivery 11/03/2027 to 12/03/2027"],
      title: ["Product", "Quantity", "Notes"],
      amountTitle: "Quantity",
      rows: [
        ["French roll", "1700", ""],
        ["Ciabatta", "20", ""],
      ],
    },
    "orders by weekday": {
      right: ["Week 2027-03-08 to 2027-03-13"],
      wrongDays: ["Week 2027-03-15 to 2027-03-20", "Week of 2027-03-15", "Week 11 - 03/15/2027 to 03/20/2027"],
      title: ["Customer", "Product", "Wed", "Thu", "Fri"],
      amountTitle: null,
      rows: [
        ["Arco do Vale", "French roll", "850", "1700", "1600"],
        ["Lua de Quintal", "French roll", "850", "800", "900"],
      ],
    },
    "the plan of the week": {
      right: ["Week 2027-03-08 to 2027-03-13"],
      wrongDays: ["Week 2027-03-22 to 2027-03-27", "Week of 2027-03-22", "Week ending 03/27/2027"],
      title: ["Product", "Fri", "Sat"],
      amountTitle: null,
      rows: [
        ["French roll", "4100", "3950"],
        ["Ciabatta", "270", "300"],
      ],
    },
    "the stock": {
      right: ["Count of 2027-03-10"],
      wrongDays: ["Count of 2027-01-05", "Count 2/28", "Count of January 5"],
      title: ["Ingredient", "On hand (kg)"],
      amountTitle: "On hand (kg)",
      rows: [
        ["Wheat flour", "1700"],
        ["Salt", "50"],
      ],
    },
  },
  otherWeeks: ["Next week", "Numbers of last month", "Christmas plan"],
  otherPeriods: ["Average of the last 4 weeks", "February closing"],
  otherCustomers: ["Farol de Papel", "Order Farol de Papel", "Farol de Papel and Trilho Manso"],
  past: ["Average sales by weekday", "Leftover", "Canceled orders"],
  neutral: ["Clay Oven Bakery", "Route 2", "Phone: 2055-0100", "Checked by: Ana", "March", "Week 10", "Page 1/2"],
  printed: ["Printed 2027-03-10", "Issued on 2027-03-05", "Payment due 2027-03-31", "Rev. 2027-03-09"],
  beside: ["Checked by:", "Ana", "Shift", "night", "Version B"],
  note: (day) => `Note: ${day}`,
};

const languages: Record<Language, Words> = { "pt-BR": portuguese, en: english };
const tableNames = Object.keys(portuguese.tables);
const cases = (["pt-BR", "en"] as const).flatMap((language) => tableNames.map((table) => [table, language] as const));

function setUp(name: string, language: Language) {
  const words = languages[language];
  const table = words.tables[name];
  if (!table) throw new Error(name);

  async function read(rows: readonly Row[], sheetName = words.sheet) {
    const text = rows.map((cells) => cells.map((cell) => `"${cell}"`).join(";")).join("\n");
    const sheets = (await sheetsIn(text)).map((sheet) => ({ ...sheet, name: sheetName }));
    const plan = planWith(sheets, await untouchedSource(WEDNESDAY_BAKE));
    const isReported =
      plan.questions.length > 0 ||
      plan.leftOut.length > 0 ||
      plan.tables.every(({ status }) => status !== "recognized");
    return { changes: newValues(plan), questions: plan.questions.map(({ id }) => id), isReported };
  }

  const inRowsOf = (statement: string): Row[] => [
    [statement],
    [statement, "Ana"],
    [...words.beside.slice(0, 3), statement],
    [...words.beside.slice(0, 2), statement, ...words.beside.slice(2)],
  ];
  return { words, table, read, inRowsOf };
}

describe("a statement around a table that says something else", () => {
  it.each(cases)("stops the numbers of %s (%s)", async (name, language) => {
    const { words, table, read, inRowsOf } = setUp(name, language);
    const { title, rows, amountTitle } = table;
    const right = table.right.map((line) => [line]);
    const print = words.printed[0] ?? "";
    const wrongs = [
      ...table.wrongDays,
      ...words.otherWeeks,
      ...words.otherPeriods,
      ...words.otherCustomers,
      ...words.past,
    ];
    const silent: string[] = [];
    const check = async (place: string, wrong: string, all: readonly Row[], sheetName?: string) => {
      const { changes, isReported } = await read(all, sheetName);
      if (Object.keys(changes).length > 0 || !isReported) silent.push(`${place}: ${wrong} ${JSON.stringify(changes)}`);
    };
    for (const wrong of wrongs) {
      for (const [width, row] of inRowsOf(wrong).entries()) {
        await check(`row ${width}, alone`, wrong, [row, title, ...rows]);
        await check(`row ${width}, below the right one`, wrong, [...right, row, title, ...rows]);
        await check(`row ${width}, above the right one`, wrong, [row, ...right, title, ...rows]);
        await check(`row ${width}, beside the right one`, wrong, [[...row, ...table.right], title, ...rows]);
        await check(`row ${width}, with a print date`, wrong, [...right, row, [print], title, ...rows]);
      }
      await check("in one cell with a print date", wrong, [...right, [`${wrong} (${print})`], title, ...rows]);
      await check("in the name of the sheet", wrong, [...right, title, ...rows], wrong.replaceAll("/", "-"));
      if (amountTitle !== null) {
        const inTitle = title.map((one) => (one === amountTitle ? `${one} ${wrong}` : one));
        await check("in the title of the numbers", wrong, [...right, inTitle, ...rows]);
      }
    }
    expect(silent).toEqual([]);
  });

  it.each(cases)("stops the rows of %s below it (%s)", async (name, language) => {
    const { words, table, read, inRowsOf } = setUp(name, language);
    const { title, rows } = table;
    const right = table.right.map((line) => [line]);
    const [first = [], ...others] = rows;
    const below = Object.keys((await read([...right, title, ...others])).changes);
    const silent: string[] = [];
    const check = async (place: string, all: readonly Row[]) => {
      const { changes, isReported } = await read(all);
      if (below.some((key) => key in changes) || !isReported) silent.push(`${place} ${JSON.stringify(changes)}`);
    };
    for (const wrong of [...table.wrongDays, ...words.otherWeeks]) {
      for (const row of inRowsOf(wrong)) {
        await check(`first: ${row.join(" | ")}`, [...right, title, row, ...others]);
        await check(`between: ${row.join(" | ")}`, [...right, title, first, row, ...others]);
      }
      await check(`note: ${wrong}`, [...right, title, first, [words.note(wrong)], ...others]);
    }
    expect(below.length).toBeGreaterThan(0);
    expect(silent).toEqual([]);
  });
});

describe("a statement around a table that agrees or says nothing about it", () => {
  it.each(cases)("changes nothing for %s (%s)", async (name, language) => {
    const { words, table, read, inRowsOf } = setUp(name, language);
    const { title, rows } = table;
    const right = table.right.map((line) => [line]);
    const expected = await read([...right, title, ...rows]);
    expect(expected.questions).toEqual([]);
    expect(Object.keys(expected.changes).length).toBeGreaterThan(0);
    const other: string[] = [];
    const check = async (place: string, all: readonly Row[], sheetName?: string) => {
      const { changes, questions } = await read(all, sheetName);
      if (questions.length > 0 || JSON.stringify(changes) !== JSON.stringify(expected.changes))
        other.push(`${place} ${JSON.stringify(changes)} ${questions.join(" ")}`);
    };
    const day = table.right.at(-1) ?? "";
    for (const statement of [day, ...words.neutral, ...words.printed]) {
      for (const row of inRowsOf(statement)) {
        await check(`above: ${row.join(" | ")}`, [row, ...right, title, ...rows]);
        await check(`below: ${row.join(" | ")}`, [...right, row, title, ...rows]);
        await check(`beside: ${row.join(" | ")}`, [...right.slice(0, -1), [...row, day], title, ...rows]);
      }
      await check(`in one cell: ${statement}`, [...right.slice(0, -1), [`${day} (${statement})`], title, ...rows]);
      await check(`after the table: ${statement}`, [...right, title, ...rows, [statement]]);
      const between = [...rows.slice(0, 1), [words.note(statement)], ...rows.slice(1)];
      await check(`in a note: ${statement}`, [...right, title, ...between]);
    }
    for (const sheetName of words.neutral)
      await check(`sheet: ${sheetName}`, [...right, title, ...rows], sheetName.replaceAll("/", "-"));
    expect(other).toEqual([]);
  });
});
