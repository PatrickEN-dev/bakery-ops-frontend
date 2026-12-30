import { describe, expect, it } from "vitest";
import {
  newValues,
  planFor,
  planWith,
  SATURDAY_BAKE,
  sheetsIn,
  summaryOf,
  untouchedSource,
  WEDNESDAY_BAKE,
  type ImportOptions,
} from "./test-bakery";

const lines = (...rows: string[]) => rows.join("\n");

async function read(text: string, options?: ImportOptions) {
  const plan = await planFor(text, options);
  return { ...summaryOf(plan), questions: plan.questions.map(({ id }) => id) };
}

async function readTabs(tabs: Record<string, string>, bake = WEDNESDAY_BAKE) {
  const sheets = await Promise.all(
    Object.entries(tabs).map(async ([name, text]) => (await sheetsIn(text)).map((sheet) => ({ ...sheet, name }))),
  );
  const plan = planWith(sheets.flat(), await untouchedSource(bake));
  return { ...summaryOf(plan), questions: plan.questions.map(({ id }) => id) };
}

describe("a customer alone in its row", () => {
  const inThreeColumns = (stranger: string) =>
    lines(
      "Deliveries for 2027-03-11,,,",
      "Customer,Product,Quantity,Notes",
      "Arco do Vale,,,",
      ",French roll,1800,",
      stranger,
      ",Ciabatta,40,",
      ",Hot dog bun,90,",
      "Lua de Quintal,,,",
      ",French roll,850,",
    );

  it.each(["Blue Corner Deli,,,", "Blue Corner Deli,,,Route 2", "Blue Corner Deli,,,2"])(
    "takes its breads away from the customer above when it is not on the site: %s",
    async (stranger) => {
      const plan = await planFor(inThreeColumns(stranger));
      expect(newValues(plan)).toEqual({ "orders/arco/french-roll": 1_800, "orders/lua/french-roll": 850 });
      expect(plan.questions).toEqual([]);
      expect(plan.leftOut).toMatchObject([
        { reason: "unknown-name", row: 6, detail: "Blue Corner Deli" },
        { reason: "unknown-name", row: 7, detail: "Blue Corner Deli" },
      ]);
    },
  );

  it("does the same in the column of the breads", async () => {
    const text = lines(
      "Entrega 11/03/2027;",
      "Produto;Quantidade",
      "Arco do Vale;",
      "Pão francês;1700",
      "Padaria do João;",
      "Ciabatta;80",
      "Farol de Papel;",
      "Pão de queijo;300",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700, "orders/farol/cheese-bread": 300 },
        questions: [],
        leftOut: ["unknown-name 6"],
      }),
    );
  });

  describe("below the only customer of the file", () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Entrega: 11/03/2027",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Padaria do João;",
      "Ciabatta;80",
      "Confeitaria;",
      "Pão doce;150",
      "Obrigado pela preferência",
    );
    const arco = { "orders/arco/french-roll": 1_700 };
    const id = "one-customer/file/3/0/arco";

    it("asks once whose breads are below names that are not on the site", async () => {
      const plan = await planFor(text);
      expect(newValues(plan)).toEqual(arco);
      expect(plan.questions).toEqual([
        { id, type: "one-customer", customerId: "arco", names: ["Padaria do João", "Confeitaria"] },
      ]);
      expect(plan.leftOut).toEqual([]);
    });

    it("follows the answer", async () => {
      expect(await read(text, { answers: { [id]: "yes" } })).toEqual(
        expect.objectContaining({
          changes: { ...arco, "orders/arco/ciabatta": 80, "orders/arco/sweet-bun": 150 },
          leftOut: [],
        }),
      );
      expect(await read(text, { answers: { [id]: "no" } })).toEqual(
        expect.objectContaining({
          changes: arco,
          leftOut: ["unknown-name 6", "unknown-name 8"],
        }),
      );
    });
  });

  it("is still in doubt below a day", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Produto;Quantidade",
      "Padaria do João;",
      "Entrega 11/03/2027;",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({ changes: {}, questions: ["one-customer/file/2/0/arco"], leftOut: [] }),
    );
  });

  it.each([
    ["the only customer", "Cliente: Arco do Vale", []],
    ["one of several customers", "", ["Farol de Papel;", "Mini francês;300", "Arco do Vale;"]],
  ])("is not a bread of %s that is not on the site and has a quantity", async (_, title, customers) => {
    const text = lines(
      title,
      "Entrega: 11/03/2027",
      "Produto;Quantidade",
      ...customers,
      "Pão francês;1700",
      "Pão estranho;20",
      "Pão doce;150",
      "Ciabatta;80",
    );
    const { changes, questions, leftOut } = await read(text);
    expect(changes).toMatchObject({
      "orders/arco/french-roll": 1_700,
      "orders/arco/sweet-bun": 150,
      "orders/arco/ciabatta": 80,
    });
    expect(questions).toEqual([]);
    expect(leftOut).toEqual([expect.stringContaining("unknown-name")]);
  });

  it("is not a note beside the quantities", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Entrega: 11/03/2027",
      "Produto;Quantidade;Obs",
      "Pão francês;1700;",
      ";;entregar cedo",
      "Ciabatta;80;",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700, "orders/arco/ciabatta": 80 },
        questions: [],
        leftOut: [],
      }),
    );
  });

  it("does not ask about a bread of the site that has no quantity", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Entrega: 11/03/2027",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Pão doce;",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700, "orders/arco/ciabatta": 80 },
        questions: [],
        leftOut: [],
      }),
    );
  });

  it.each([
    ["Customer: Lua de Quintal,,Route 2,5:30 am", []],
    ["Customer:,Lua de Quintal,Route,2", []],
    ["Lua de Quintal,,Route 2,5:30 am", []],
    ["Lua de Quintal,,Route,2", []],
    ["Customer: Lua de Quintal,2,boxes,", ["unknown-name 5"]],
  ])("starts its orders whatever else its row has: %s", async (heading, leftOut) => {
    const text = lines(
      "Delivery 2027-03-11,,,",
      "Customer: Arco do Vale,,,",
      "Product,Quantity,Unit,Notes",
      "French roll,1700,ea,",
      heading,
      "Sweet bun,115,ea,",
      "Hot dog bun,130,ea,",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700, "orders/lua/sweet-bun": 115, "orders/lua/hot-dog-bun": 130 },
        questions: [],
        leftOut,
      }),
    );
  });

  it("is not a row of an order that starts with its delivery", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Dia;Produto;Quantidade",
      "Entrega 11/03/2027;Pão francês;1700",
      "Entrega 11/03/2027;Pão estranho;20",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700 },
        leftOut: ["unknown-name 4"],
      }),
    );
  });

  it("is known with the date in the same cell, above and inside the table", async () => {
    const text = lines(
      "Arco do Vale - 11/03/2027",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Farol de Papel - 12/03/2027;",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700 },
        questions: [],
        leftOut: ["other-bake 5"],
      }),
    );
  });

  it.each(["Arco do Vale (matriz)", "012 - Arco do Vale"])(
    "is asked about when its name is only similar: %s",
    async (name) => {
      const text = lines(`Cliente: ${name}`, "Entrega 11/03/2027", "Produto;Quantidade", "Pão francês;1700");
      const { questions } = await planFor(text);
      expect(questions).toMatchObject([{ type: "same-name", kind: "customer", text: name, itemId: "arco" }]);
      const answers = { [questions[0]?.id ?? ""]: "yes" };
      expect((await read(text, { answers })).changes).toEqual({ "orders/arco/french-roll": 1_700 });
    },
  );
});

describe("a day alone in its row", () => {
  const thursday = { "orders/arco/french-roll": 1_800, "orders/arco/ciabatta": 10 };
  const matrix = (day: string) =>
    lines(
      "Orders for delivery 2027-03-11,,",
      "Customer,French roll,Ciabatta",
      "Arco do Vale,1800,10",
      day,
      "Campo Sereno,330,20",
    );

  it.each(["Friday 2027-03-12,,", "Sexta 12/03,,", "2027-03-12,,", "Sexta-feira,,"])(
    "takes the orders below it out of this bake: %s",
    async (day) => {
      expect(await read(matrix(day))).toEqual(
        expect.objectContaining({
          changes: thursday,
          questions: [],
          leftOut: ["other-bake 5", "other-bake 5"],
        }),
      );
    },
  );

  it("does the same in a list", async () => {
    const text = lines(
      "Entrega 11/03/2027;;",
      "Cliente;Produto;Quantidade",
      "Arco do Vale;Pão francês;1800",
      "Sexta 12/03;;",
      "Campo Sereno;Pão francês;330",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_800 },
        questions: [],
        leftOut: ["other-bake 5"],
      }),
    );
  });

  it("states the bake when the file has no title", async () => {
    const text = lines(
      "Cliente;Pão francês;Ciabatta",
      "Quinta, 11/03/2027;;",
      "Arco do Vale;1800;10",
      "Sexta, 12/03/2027;;",
      "Campo Sereno;330;20",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: thursday,
        questions: [],
        leftOut: ["other-bake 5", "other-bake 5"],
      }),
    );
  });
});

describe("a day that is written in words", () => {
  const matrix = (day: string) =>
    lines("Entrega 11/03/2027", "Cliente;Pão francês", "Arco do Vale;1800", day, "Campo Sereno;330");

  it.each(["Sexta-feira, 12 de março", "12-Mar", "Pedidos de sexta", "Amanhã", "Next week"])(
    "is asked about before the orders below it are taken: %s",
    async (day) => {
      const id = `stated-day/orders/file/${day}`;
      expect(await read(matrix(day))).toEqual(
        expect.objectContaining({
          changes: { "orders/arco/french-roll": 1_800 },
          questions: [id],
          leftOut: [],
        }),
      );
      expect(await read(matrix(day), { answers: { [id]: "no" } })).toEqual(
        expect.objectContaining({ leftOut: ["other-bake 5"] }),
      );
    },
  );

  it("is not seen in the row of a customer with orders", async () => {
    expect(await read(matrix("Quinta do Lago;300"))).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_800, "orders/campo/french-roll": 330 },
        questions: ["name/customer/quinta do lago"],
      }),
    );
  });

  it("may also be a customer among the breads of another one", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Entrega: 11/03/2027",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Pedidos de sexta;",
      "Ciabatta;80",
    );
    const questions = ["stated-day/orders/file/Pedidos de sexta", "one-customer/file/3/0/arco"];
    expect(await read(text)).toEqual(
      expect.objectContaining({ changes: { "orders/arco/french-roll": 1_700 }, questions }),
    );
  });

  it.each(["Pedidos Mar Azul 3", "Pedidos Dom Pedro"])("is not a part of a name: %s", async (title) => {
    const text = lines(title, "Cliente;Pão francês", "Arco do Vale;1800");
    expect((await read(text)).questions).toEqual(["which-bake"]);
  });

  it("is not the bake day at the start of each row", async () => {
    const text = lines("Data;Cliente;Pão francês", "10/03/2027;Arco do Vale;1800", "10/03/2027;Campo Sereno;330");
    expect((await read(text)).questions).toEqual(["which-bake"]);
  });

  it("stays with the customers named below it", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Produto;Quantidade",
      "Arco do Vale;",
      "Pão francês;1700",
      "Sexta-feira, 12 de março;",
      "Arco do Vale;",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700 },
        questions: ["stated-day/orders/file/Sexta-feira, 12 de março"],
      }),
    );
  });

  it("is quoted when it is in the title", async () => {
    const text = lines("Pedidos de 12 de março", "Cliente;Pão francês", "Arco do Vale;1800");
    expect(await read(text)).toEqual(
      expect.objectContaining({ changes: {}, questions: ["stated-day/orders/file/Pedidos de 12 de março"] }),
    );
  });
});

describe("weekdays below a title with their week", () => {
  const plan = (...above: string[]) =>
    lines(...above, "Produto;seg;ter;qua;qui;sex;sáb", "Pão francês;3100;3000;3050;3900;4100;5200");
  const frenchRoll = (days: Record<string, number>) =>
    Object.fromEntries(Object.entries(days).map(([day, units]) => [`plan/2027-03-${day}/french-roll`, units]));
  const nextWeek = {
    changes: frenchRoll({ 15: 3_100, 16: 3_000, 17: 3_050 }),
    questions: [],
    leftOut: ["other-week 3", "other-week 3", "other-week 3"],
  };

  it("are the days of that week, and not the next ones with the same name", async () => {
    expect(await read(plan("Plano da semana de 15/03/2027 a 20/03/2027"))).toEqual(expect.objectContaining(nextWeek));
    expect(await read(plan("Week plan 2027-03-08 to 2027-03-13"))).toEqual(
      expect.objectContaining({
        changes: frenchRoll({ 12: 4_100, 13: 5_200 }),
        questions: [],
        leftOut: ["other-week 3", "other-week 3", "other-week 3", "other-week 3"],
      }),
    );
  });

  it("start on the only date of the title", async () => {
    expect(await read(plan("Plano da semana de 15/03/2027"))).toEqual(expect.objectContaining(nextWeek));
  });

  it("take the week from the name of the sheet", async () => {
    expect(await readTabs({ "15-03 a 20-03": plan("Plano") })).toEqual(expect.objectContaining(nextWeek));
  });

  it.each([
    ["above", (weekdays: string, dates: string) => [dates, weekdays]],
    ["below", (weekdays: string, dates: string) => [weekdays, dates]],
  ])("take the dates of the row %s them", async (_, inOrder) => {
    const header = inOrder("Produto;seg;ter;qua;qui;sex;sáb", ";15/03;16/03;17/03;18/03;19/03;20/03");
    expect(await read(lines("Plano", ...header, "Pão francês;3100;3000;3050;3900;4100;5200"))).toEqual(
      expect.objectContaining({
        changes: nextWeek.changes,
        questions: [],
      }),
    );
  });

  it("keep the days before this bake out of the orders", async () => {
    const text = lines(
      "Pedidos da semana 08/03 a 14/03/2027",
      "Cliente;Produto;seg;ter;dom",
      "Arco do Vale;Pão francês;900;800;1500",
    );
    expect(await read(text, { bake: SATURDAY_BAKE })).toEqual(
      expect.objectContaining({
        changes: {},
        questions: [],
        leftOut: ["other-bake 3", "other-bake 3", "partial-run 3"],
      }),
    );
  });
});

describe("a bake that covers two delivery days", () => {
  const matrix = (title: string) => lines(title, "Customer,French roll", "Arco do Vale,1500");
  const readOn = (text: string) => read(text, { bake: SATURDAY_BAKE });

  it("is not replaced by the orders of one of them", async () => {
    expect(await readOn(matrix("Orders for delivery 2027-03-15"))).toEqual(
      expect.objectContaining({
        changes: {},
        questions: [],
        leftOut: ["partial-run 3"],
      }),
    );
  });

  it("adds the orders of both, from two sections or from two sheets", async () => {
    const text = lines(
      "Cliente;Pão francês",
      "Entrega 14/03/2027;",
      "Arco do Vale;1700",
      "Entrega 15/03/2027;",
      "Arco do Vale;1700",
    );
    expect(await readOn(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 3_400 },
        questions: [],
        leftOut: [],
      }),
    );
    const orders = (units: number) => `Cliente;Pão francês\nArco do Vale;${units}`;
    expect(await readTabs({ "14-03": orders(1_700), "15-03": orders(1_600) }, SATURDAY_BAKE)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 3_300 },
        questions: [],
        leftOut: [],
      }),
    );
  });

  it("is asked about when one cell has both days", async () => {
    const id = "stated-day/orders/file/14 e 15/03/2027";
    const text = matrix("Entrega 14 e 15/03/2027");
    expect(await readOn(text)).toEqual(expect.objectContaining({ changes: {}, questions: [id] }));
    expect(await read(text, { bake: SATURDAY_BAKE, answers: { [id]: "yes" } })).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_500 },
      }),
    );
  });

  it("is still taken as a whole when the title has both days", async () => {
    expect(await readOn(matrix("Delivery 2027-03-14,Delivery 2027-03-15"))).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_500 },
        questions: [],
        leftOut: [],
      }),
    );
  });
});

describe("one date above the forms of several customers", () => {
  const forms = (date: string) =>
    lines(
      `Orders for delivery ${date},`,
      "Customer: Arco do Vale,",
      "Product,Quantity",
      "French roll,1700",
      ",",
      "Customer: Farol de Papel,",
      "Product,Quantity",
      "Ciabatta,80",
    );
  const orders = { "orders/arco/french-roll": 1_700, "orders/farol/ciabatta": 80 };

  it("is the date of all of them", async () => {
    expect(await read(forms("2027-03-11"))).toEqual(
      expect.objectContaining({ changes: orders, questions: [], leftOut: [] }),
    );
    const id = "stated-day/orders/file/2027-03-12";
    expect(await read(forms("2027-03-12"))).toEqual(expect.objectContaining({ changes: {}, questions: [id] }));
    expect(await read(forms("2027-03-12"), { answers: { [id]: "yes" } })).toEqual(
      expect.objectContaining({ changes: orders }),
    );
  });

  it("is read above forms with more than the customer in one row", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente: Arco do Vale;;Rota;2",
      "Produto;Quantidade;Unidade;Obs",
      "Pão francês;1700;un;",
      "Cliente: Farol de Papel;Entrega 11/03/2027;Rota;3",
      "Produto;Quantidade;Unidade;Obs",
      "Ciabatta;80;un;",
    );
    expect(await read(text)).toEqual(expect.objectContaining({ changes: orders, questions: [], leftOut: [] }));
  });

  it("gives way to the date of a form", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente: Arco do Vale",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Farol de Papel - 12/03/2027",
      "Produto;Quantidade",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700 },
        questions: [],
        leftOut: ["other-bake 7"],
      }),
    );
  });

  it("is asked about once when it is the name of the sheet", async () => {
    const text = forms("").replace("Orders for delivery ,\n", "");
    expect((await readTabs({ "12-03": text })).questions).toEqual(["stated-day/orders/12-03/12-03"]);
  });

  it("is not the date of a form with a title of its own", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente: Arco do Vale",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Cliente: Farol de Papel",
      "Pedidos especiais",
      "Produto;Quantidade",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700 },
        questions: ["stated-day/orders/file/11/03/2027"],
      }),
    );
  });

  it("does not bring the customer beside it along", async () => {
    const text = lines(
      "Arco do Vale - 11/03/2027",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Cliente: Mercado Novo",
      "Produto;Quantidade",
      "Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        tables: ["recognized orders", "incomplete known-customer"],
        changes: { "orders/arco/french-roll": 1_700 },
        questions: [],
      }),
    );
  });
});

describe("a file with one part for each day", () => {
  const orders = "Cliente;Produto;Quantidade\nArco do Vale;Pão francês;1700";

  it("takes the part of this bake and leaves the other days out without a question", async () => {
    expect(await readTabs({ "11-03": orders, "12-03": orders, "Loja 1": orders })).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_700 },
        questions: ["which-bake"],
        leftOut: ["other-bake 2"],
      }),
    );
  });

  it("does not take a day without orders for the day of the file", async () => {
    const text = lines("Emitido em 11/03/2027", "Cliente;Pão francês", "Entrega 12/03/2027", "Arco do Vale;1700");
    expect((await read(text)).questions).toEqual(["stated-day/orders/file/12/03/2027"]);
  });

  it("does not take the day of the stock count for the day of the orders", async () => {
    const stock = "Ingrediente;Saldo (kg)\nSal;50";
    expect((await readTabs({ "11-03": stock, "12-03": orders })).questions).toContain("stated-day/orders/12-03/12-03");
  });

  it("still asks about a week that has this bake inside, and about each day when none is of this bake", async () => {
    expect((await readTabs({ "11-03": orders, "08-03 a 14-03": orders })).questions).toEqual([
      "stated-day/orders/08-03 a 14-03/08-03 a 14-03",
    ]);
    expect((await readTabs({ "12-03": orders, "13-03": orders })).questions).toEqual([
      "stated-day/orders/12-03/12-03",
      "stated-day/orders/13-03/13-03",
    ]);
  });
});
