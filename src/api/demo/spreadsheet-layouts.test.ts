import { describe, expect, it } from "vitest";
import { newValues, planFor, planWith, sheetsIn, summaryOf, untouchedSource, WEDNESDAY_BAKE } from "./test-bakery";

const lines = (...rows: string[]) => rows.join("\n");

async function read(text: string, answers?: Record<string, string>) {
  const plan = await planFor(text, { answers });
  return { ...summaryOf(plan), questions: plan.questions.map(({ id }) => id) };
}

const allApplied = (changes: Record<string, number>) => ({ changes, questions: [], leftOut: [] });

describe("one header above the orders of several customers", () => {
  const arco = { "orders/arco/french-roll": 1_700, "orders/arco/sweet-bun": 150 };
  const farol = { "orders/farol/ciabatta": 80, "orders/farol/mini-french-roll": 300 };
  const form = (...middle: string[]) =>
    lines(
      "Cliente: Arco do Vale",
      "Entrega: 11/03/2027",
      "Produto;Quantidade",
      "Pão francês;1700",
      "Pão doce;150",
      ...middle,
      "Ciabatta;80",
      "Mini francês;300",
    );

  it.each([
    ["with a label", "Cliente: Farol de Papel"],
    ["with the label in its own cell", "Cliente;Farol de Papel"],
    ["with only the name", "Farol de Papel"],
    ["with the same delivery repeated", "Farol de Papel\nEntrega: 11/03/2027"],
  ])("gives each customer the rows below its name, %s", async (_, heading) => {
    expect(await read(form(heading))).toEqual(expect.objectContaining(allApplied({ ...arco, ...farol })));
  });

  it("reads the example in English", async () => {
    const text =
      "Customer: Arco do Vale,\nDelivery: 2027-03-11,\nProduct,Quantity\nFrench roll,1700\nCustomer: Farol de Papel,\nCiabatta,80";
    expect(await read(text)).toEqual(
      expect.objectContaining(allApplied({ "orders/arco/french-roll": 1_700, "orders/farol/ciabatta": 80 })),
    );
  });

  it("leaves out the rows below a name that is not on the site", async () => {
    const plan = await planFor(form("Cliente: Mercado Novo"));
    expect(newValues(plan)).toEqual(arco);
    expect(plan.leftOut).toMatchObject([
      { reason: "unknown-name", row: 7, detail: "Mercado Novo" },
      { reason: "unknown-name", row: 8, detail: "Mercado Novo" },
    ]);
  });

  it("asks about a name that is only similar", async () => {
    const text = form("Farol de Papeis");
    const id = "name/customer/farol de papeis";
    expect(await read(text)).toEqual(expect.objectContaining({ changes: arco, questions: [id], leftOut: [] }));
    expect((await read(text, { [id]: "yes" })).changes).toEqual({ ...arco, ...farol });
    expect(await read(text, { [id]: "no" })).toEqual(
      expect.objectContaining({
        changes: arco,
        leftOut: ["refused-name 7", "refused-name 8"],
      }),
    );
  });

  it("leaves out the rows below another delivery day", async () => {
    expect(await read(form("Entrega: 12/03/2027"))).toEqual(
      expect.objectContaining({
        changes: arco,
        questions: [],
        leftOut: ["other-bake 7", "other-bake 8"],
      }),
    );
  });

  it("reads names that stand alone in the column of the customers", async () => {
    const text = lines(
      "Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale",
      ";Pão francês;11/03/2027;1700",
      "Farol de Papel",
      ";Ciabatta;11/03/2027;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining(allApplied({ "orders/arco/french-roll": 1_700, "orders/farol/ciabatta": 80 })),
    );
  });

  it("imports nothing when a customer has a number among the breads", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Produto;Quantidade",
      "Arco do Vale;",
      "Pão francês;1700",
      "Farol de Papel;20",
      "Ciabatta;80",
    );
    expect(newValues(await planFor(text))).toEqual({});
  });

  it("does not take a customer without orders for the customer of the rows below", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      ";Pão francês;Ciabatta",
      "Arco do Vale;1700;20",
      "Trilho Manso;;",
      "Farol de Papel;120;80",
      "Mercado Novo;10;20",
    );
    const plan = await planFor(text);
    expect(Object.keys(newValues(plan)).toSorted()).toEqual([
      "orders/arco/ciabatta",
      "orders/arco/french-roll",
      "orders/farol/ciabatta",
      "orders/farol/french-roll",
    ]);
    expect(summaryOf(plan).leftOut).toEqual(["unknown-name 6", "unknown-name 6"]);
  });
});

describe("numbers and units below an empty title", () => {
  const morningAndAfternoon = lines(
    "Pedidos para entrega em 11/03/2027",
    "Cliente;Pão francês;;Ciabatta;",
    ";Manhã;Tarde;Manhã;Tarde",
    "Arco do Vale;1000;800;20;10",
    "Farol de Papel;60;40;30;20",
  );

  it("asks before importing a table without them", async () => {
    const plan = await planFor(morningAndAfternoon);
    expect(newValues(plan)).toEqual({});
    expect(plan.questions).toMatchObject([
      { id: "untitled/file/2/0", type: "untitled-columns", sheetName: "file", letters: ["C", "E"] },
    ]);
  });

  it("names them among what was not used, and does nothing after a no", async () => {
    const accepted = await planFor(morningAndAfternoon, { answers: { "untitled/file/2/0": "yes" } });
    expect(newValues(accepted)).toMatchObject({ "orders/arco/french-roll": 1_000, "orders/arco/ciabatta": 20 });
    expect(accepted.tables).toMatchObject([
      {
        unusedColumns: [
          { title: "", letters: "C" },
          { title: "", letters: "E" },
        ],
      },
    ]);
    expect(await read(morningAndAfternoon, { "untitled/file/2/0": "no" })).toEqual(
      expect.objectContaining({
        tables: ["refused"],
        changes: {},
        leftOut: [],
      }),
    );
  });

  it("asks about a comma file whose decimals were split in two columns", async () => {
    const text = "Ingrediente,Estoque kg\nFarinha de trigo,1500,5\nSal,50\nMargarina,95,75";
    expect(await read(text)).toEqual(expect.objectContaining({ changes: {}, questions: ["untitled/file/1/0"] }));
  });

  it("reads units that stand beside the number without a title", async () => {
    const text = "Cliente;Produto;Entrega;Quantidade;\nTrilho Manso;Pão de queijo;11/03/2027;10;dz";
    expect(await read(text)).toEqual(expect.objectContaining(allApplied({ "orders/trilho/cheese-bread": 120 })));
  });

  it("does not ask about row numbers in front of the table, and names them", async () => {
    const plan = await planFor(";Cliente;Produto;Entrega;Quantidade\n0;Arco do Vale;Ciabatta;11/03/2027;20");
    expect(plan.questions).toEqual([]);
    expect(newValues(plan)).toEqual({ "orders/arco/ciabatta": 20 });
    expect(plan.tables).toMatchObject([{ unusedColumns: [{ title: "", letters: "A" }] }]);
  });
});

describe("a forecast beside the orders of customers", () => {
  it.each([
    ["Forecast;Order", "2000;1700", "2000", "1700"],
    ["Previsão;Pedido", "2000;1700", "2000", "1700"],
    ["Pedido;Planejado", "1700;2000", "2000", "1700"],
  ])("asks which column has the orders: %s", async (titles, values) => {
    const text = `Cliente;Produto;Entrega;${titles}\nArco do Vale;Pão francês;11/03/2027;${values}`;
    const plan = await planFor(text);
    const [question] = plan.questions;
    expect(newValues(plan)).toEqual({});
    expect(question).toMatchObject({ type: "meaning", reason: "unclear-columns", options: [{}, {}] });
    if (question?.type !== "meaning") throw new Error("another question");
    const option = question.options.find(({ title }) => /^(Order|Pedido)$/.test(title));
    const answered = await planFor(text, { answers: { [question.id]: option?.id ?? "" } });
    expect(newValues(answered)).toEqual({ "orders/arco/french-roll": 1_700 });
  });

  it.each([
    [
      "a quantity beside the number of the order",
      "Pedido;Cliente;Produto;Entrega;Quantidade\n4512;Arco do Vale;Pão francês;11/03/2027;1700",
      { "orders/arco/french-roll": 1_700 },
    ],
    ["a plan", "Dia;Produto;Previsão\n12/03/2027;Ciabatta;270", { "plan/2027-03-12/ciabatta": 270 }],
  ])("still reads %s without a question", async (_, text, changes) => {
    expect(await read(text)).toEqual(expect.objectContaining(allApplied(changes)));
  });
});

describe("a title with the date of another day", () => {
  const plan = (title: string) => lines(title, "Produto;seg;ter;sex;sáb", "Pão francês;4100;4000;4300;5200");
  const matrix = (title: string) => lines(title, "Cliente;Pão francês;Ciabatta", "Arco do Vale;1500;20");
  const weekdays = (title: string) => lines(title, "Cliente;Produto;qua;qui;sex", "Arco do Vale;Pão francês;1;1500;2");

  it.each([
    "Plano da semana de 22/02/2027 a 28/02/2027",
    "Semana de 22 a 28/02/2027",
    "Semana 04/03 a 10/03",
    "Week of 03/01/2027 to 03/07/2027",
    "Semana de 1/3 a 7/3",
  ])("asks before importing the plan of %s", async (title) => {
    const { changes, questions } = await read(plan(title));
    const [id = ""] = questions;
    expect(changes).toEqual({});
    expect(questions).toEqual([expect.stringContaining("stated-day/plan/file/")]);
    expect(Object.keys((await read(plan(title), { [id]: "yes" })).changes)).toHaveLength(4);
    expect(await read(plan(title), { [id]: "no" })).toEqual(
      expect.objectContaining({ changes: {}, leftOut: Array(4).fill("other-week 3") }),
    );
  });

  it.each([
    "Plano da semana de 12/03/2027 a 18/03/2027",
    "Mês de 01/03/2027 a 31/03/2027",
    "Previsão emitida em 10/03/2027",
    "Plano da semana, página 1/2",
    "Plano da semana, turno 06:10-14:30",
  ])("does not ask about the plan of %s", async (title) => {
    const { changes, questions } = await read(plan(title));
    expect(questions).toEqual([]);
    expect(Object.keys(changes)).toHaveLength(4);
  });

  it("asks about orders by weekday of an old week, and not about those of this one", async () => {
    const old = "stated-day/orders/file/22/02/2027 a 28/02/2027";
    const imported = { "orders/arco/french-roll": 1_500 };
    expect(await read(weekdays("Semana de 22/02/2027 a 28/02/2027"))).toEqual(
      expect.objectContaining({ changes: {}, questions: [old] }),
    );
    expect((await read(weekdays("Semana de 22/02/2027 a 28/02/2027"), { [old]: "yes" })).changes).toEqual(imported);
    expect(await read(weekdays("Semana de 08/03 a 14/03"))).toEqual(
      expect.objectContaining({ changes: imported, questions: [] }),
    );
  });

  it("asks about orders with the date that the title gives", async () => {
    const title = "Pedidos para entrega em 12/03/2027";
    const id = "stated-day/orders/file/12/03/2027";
    const { questions } = await planFor(matrix(title));
    expect(questions).toEqual([{ id, type: "stated-day", kind: "orders", sheetName: "file", stated: ["12/03/2027"] }]);
    expect(await read(matrix(title), { [id]: "yes" })).toEqual(
      expect.objectContaining({ questions: [id], leftOut: [] }),
    );
    expect(await read(matrix(title), { [id]: "no" })).toEqual(
      expect.objectContaining({
        changes: {},
        leftOut: ["other-bake 3", "other-bake 3"],
      }),
    );
  });

  it.each(["08/03/2027 a 14/03/2027", "11/03/2027 a 17/03/2027"])(
    "asks about orders of a whole week, even when this bake is inside it: %s",
    async (week) => {
      const plan = await planFor(matrix(`Pedidos de ${week}`));
      expect(newValues(plan)).toEqual({});
      expect(plan.questions).toMatchObject([{ id: `stated-day/orders/file/${week}`, type: "stated-day" }]);
    },
  );

  it("does not ask about an old date above orders that have their own dates", async () => {
    const text = lines(
      "Emitido em 05/01/2027",
      "Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;Pão francês;11/03/2027;1700",
    );
    expect(await read(text)).toEqual(expect.objectContaining(allApplied({ "orders/arco/french-roll": 1_700 })));
  });

  it("quotes every date of the titles, so that the date of the file does not pass for the delivery", async () => {
    const text = `Emitido em 10/03/2027\n${matrix("Entrega: 12/03/2027")}`;
    const { questions } = await planFor(text);
    expect(questions).toMatchObject([{ type: "stated-day", stated: ["10/03/2027", "12/03/2027"] }]);
  });

  it("asks everything in one step, with the bake first", async () => {
    const text = lines(
      "Pedidos de 12/03/2027",
      "Cliente;Produto;Quantidade",
      "Arco do Vale;Pão doce com creme;160",
      "Hosp. Campo Serreno;Pão doce;160",
      "Mercado Novo;Pão doce;90",
      "Arco do Vale;Ciabatta;2,5",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: {},
        questions: [
          "stated-day/orders/file/12/03/2027",
          "name/product/pao doce com creme",
          "name/customer/hosp campo serreno",
        ],
        leftOut: ["unknown-name 5", "not-whole 6"],
      }),
    );
  });

  it("does not ask about a list with weekdays in a sheet that is named after one", async () => {
    const source = await untouchedSource(WEDNESDAY_BAKE);
    const [sheet] = await sheetsIn("Cliente;Produto;Entrega;Quantidade\nArco do Vale;Pão francês;quinta;1700");
    if (!sheet) throw new Error("no sheet");
    const plan = planWith([{ ...sheet, name: "Quinta" }], source);
    expect([plan.questions, newValues(plan)]).toEqual([[], { "orders/arco/french-roll": 1_700 }]);
  });

  it("asks about a stock count whose long title has an old date", async () => {
    const title = "Contagem do estoque feita pela equipe da manhã no dia 05/01/2027";
    expect(await read(lines(title, "Ingrediente;Saldo kg", "Sal;40"))).toEqual(
      expect.objectContaining({
        changes: {},
        questions: ["stated-day/stock/file/05/01/2027"],
      }),
    );
  });
});

describe("an empty quantity beside two dates", () => {
  it.each([
    [
      "a list with customers",
      lines(
        "Customer,Product,Order date,Delivery date,Quantity",
        "Arco do Vale,French roll,2027-03-09,2027-03-11,1800",
        "Lua de Quintal,French roll,2027-03-09,2027-03-11,",
        "Campo Sereno,French roll,2027-03-09,2027-03-11,320",
      ),
      { "orders/arco/french-roll": 1_800, "orders/campo/french-roll": 320 },
    ],
    [
      "the form of one customer",
      lines(
        "Cliente: Arco do Vale",
        "Produto;Data do pedido;Entrega;Quantidade",
        "Pão francês;09/03/2027;11/03/2027;1800",
        "Ciabatta;09/03/2027;11/03/2027;",
        "Pão doce;09/03/2027;11/03/2027;150",
      ),
      { "orders/arco/french-roll": 1_800, "orders/arco/sweet-bun": 150 },
    ],
  ])("does not stop %s", async (_, text, changes) => {
    expect(await read(text)).toEqual(
      expect.objectContaining({ ...allApplied(changes), tables: ["recognized orders"] }),
    );
  });

  it.each([
    ["Cliente;Pão francês;Pão doce;Obs", "Farol de Papel;;;sem pedido"],
    ["Cliente;Pão francês;Pão doce;Obs", "Farol de Papel;no order;;"],
    [";Pão francês;Pão doce;Obs", "Farol de Papel;;;sem pedido"],
  ])("does not stop a table with a note about it: %s / %s", async (header, withoutOrder) => {
    const text = lines("Entrega 11/03/2027", header, "Arco do Vale;1700;150;", withoutOrder, "Lua de Quintal;800;110;");
    expect(await read(text)).toEqual(
      expect.objectContaining({
        tables: ["recognized orders"],
        changes: {
          "orders/arco/french-roll": 1_700,
          "orders/arco/sweet-bun": 150,
          "orders/lua/french-roll": 800,
          "orders/lua/sweet-bun": 110,
        },
        questions: [],
      }),
    );
  });

  it("does not stop a list with a note about it", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente;Produto;Quantidade;Obs",
      "Arco do Vale;Pão francês;1700;",
      "Trilho Manso;Ciabatta;;confirmar pedido",
      "Lua de Quintal;Pão francês;800;",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining(allApplied({ "orders/arco/french-roll": 1_700, "orders/lua/french-roll": 800 })),
    );
  });

  it("does not hide a new header that has dates below a date title", async () => {
    const text = lines(
      "Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;Pão francês;11/03/2027;1800",
      "Produto;Cliente;11/03/2027;12/03/2027",
      "Ciabatta;Farol de Papel;80;90",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: { "orders/arco/french-roll": 1_800, "orders/farol/ciabatta": 80 },
        questions: [],
      }),
    );
  });
});

describe("a unit in the title above the orders", () => {
  const text = (title: string) => `${title}\nCliente;Ciabatta;Pão de queijo\nLua de Quintal;8;10`;

  it.each([
    ["Pedidos em dúzias, entrega 11/03/2027", "orders/dozen", 96],
    ["Pedidos por cento, entrega 11/03/2027", "orders/hundred", 800],
    ["Pedidos em dúzias, entrega 11/03/2027", "orders/count", 8],
    ["Orders in dozens - delivery 2027-03-11", "orders/dozen", 96],
    ["Orders in hundreds - delivery 2027-03-11", "orders/hundred", 800],
  ])("asks what the numbers count: %s, answered with %s", async (title, answer, units) => {
    expect(await read(text(title))).toEqual(expect.objectContaining({ changes: {}, questions: ["meaning/file/2/0"] }));
    const { changes } = await read(text(title), { "meaning/file/2/0": answer });
    expect(changes).toMatchObject({ "orders/lua/ciabatta": units });
  });

  it("asks when only some of the numbers have their own unit", async () => {
    const [sheet] = await sheetsIn("Pedidos em dúzias, entrega 11/03/2027\nCliente;Ciabatta\nLua de Quintal;8 dz");
    const eight = {
      number: 4,
      cells: [{ kind: "text", text: "Arco do Vale" } as const, { kind: "number", number: 8 } as const],
    };
    const sheets = sheet ? [{ ...sheet, rows: [...sheet.rows, eight] }] : [];
    const { changes, questions } = planWith(sheets, await untouchedSource(WEDNESDAY_BAKE));
    expect(changes).toEqual([]);
    expect(questions).toMatchObject([{ type: "meaning", options: [{ unit: "dozen" }, { unit: "count" }] }]);
  });

  it("asks about a weight above the orders", async () => {
    const byWeight = lines(
      "Pedidos em kg - entrega 11/03/2027",
      "Cliente;Ciabatta;Pão de queijo",
      "Lua de Quintal;17;6",
    );
    expect(await read(byWeight)).toEqual(expect.objectContaining({ changes: {}, questions: ["meaning/file/2/0"] }));
    expect((await read(byWeight, { "meaning/file/2/0": "orders/kilogram" })).changes).toEqual({
      "orders/lua/ciabatta": 200,
      "orders/lua/cheese-bread": 200,
    });
  });

  it("does not ask when each number has its own unit, or when the title has no unit of a bread", async () => {
    const withUnits = lines("Pedidos em dúzias, entrega 11/03/2027", "Cliente;Ciabatta", "Lua de Quintal;8 dz");
    expect(await read(withUnits)).toEqual(expect.objectContaining(allApplied({ "orders/lua/ciabatta": 96 })));
    const withColumn = lines(
      "Pedidos em dúzias, entrega 11/03/2027",
      "Cliente;Produto;Unidade;Quantidade",
      "Lua de Quintal;Ciabatta;un;80",
    );
    expect(await read(withColumn)).toEqual(expect.objectContaining(allApplied({ "orders/lua/ciabatta": 80 })));
    expect((await read(text("Pedidos, caixa 3, entrega 11/03/2027"))).questions).toEqual([]);
    expect((await read(text("Pedidos da loja G, entrega 11/03/2027"))).questions).toEqual([]);
  });
});

describe("a unit above the prices", () => {
  it.each([
    ["Tabela de venda (preço por kg)\nProduto;Preço\nPão de forma;12,00", "sale-prices", "white-loaf", 600, 1_200],
    ["Preços por kg\nIngrediente;Preço\nSal;1,80", "pack-prices", "salt", 4_500, 180],
  ])("asks what the price is of: %s", async (text, kind, item, byWeight, byItem) => {
    const id = "meaning/file/2/0";
    expect(await read(text)).toEqual(expect.objectContaining({ changes: {}, questions: [id] }));
    const target = `${kind}/${item}`;
    const answered = async (unit: string) =>
      (await read(text, { [id]: `${kind}/${unit}/1`, [`value/${target}`]: "yes" })).changes;
    expect(await answered("kilogram")).toEqual({ [target]: byWeight });
    expect(await answered(kind === "sale-prices" ? "count" : "pack")).toEqual({ [target]: byItem });
  });
});

describe("a row of units below the titles", () => {
  it("is the unit of each column", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente;Ciabatta;Pão de queijo;Pão francês",
      ";dz;kg;",
      "Lua de Quintal;8;3;950",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining(
        allApplied({ "orders/lua/ciabatta": 96, "orders/lua/cheese-bread": 100, "orders/lua/french-roll": 950 }),
      ),
    );
  });

  it("wins over the unit in the title", async () => {
    const text = lines("Pedidos em dúzias, entrega 11/03/2027", "Cliente;Ciabatta", ";un", "Lua de Quintal;80");
    expect(await read(text)).toEqual(expect.objectContaining(allApplied({ "orders/lua/ciabatta": 80 })));
  });

  it("is not a customer whose name has a unit", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Entrega: 11/03/2027",
      "Produto;Quantidade",
      "Restaurante a Quilo;",
      "Pão francês;1700",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({ changes: {}, questions: ["one-customer/file/3/0/arco"] }),
    );
  });

  it("is used in a list too", async () => {
    const text = lines("Cliente;Produto;Entrega;Quantidade", ";;;dz", "Lua de Quintal;Ciabatta;11/03/2027;8");
    expect(await read(text)).toEqual(expect.objectContaining(allApplied({ "orders/lua/ciabatta": 96 })));
  });
});

describe("two columns that can be the quantity", () => {
  it.each([
    ["Customer,Product,Delivery date,Last order,This order\nArco do Vale,French roll,2027-03-11,1900,1700", "orders/4"],
    ["Cliente;Produto;Entrega;Pedido anterior;Pedido atual\nArco do Vale;Pão francês;11/03/2027;1900;1700", "orders/4"],
  ])("are the options of a question about orders", async (text, answer) => {
    const { questions } = await planFor(text);
    expect(questions).toMatchObject([{ type: "meaning", options: [{ letters: "D" }, { letters: "E" }] }]);
    expect((await read(text, { [questions[0]?.id ?? ""]: answer })).changes).toEqual({
      "orders/arco/french-roll": 1_700,
    });
  });

  it("are the options of a question about a stock count, with the total", async () => {
    const text = "Ingrediente;Câmara fria (kg);Depósito (kg);Total (kg)\nSal;20;30;50\nMargarina;40;50;90";
    const { questions } = await planFor(text);
    expect(questions).toMatchObject([
      { type: "meaning", options: [{ letters: "B" }, { letters: "C" }, { letters: "D" }] },
    ]);
    expect((await read(text, { "meaning/file/1/0": "stock/3" })).changes).toEqual({
      "stock/salt": 50_000,
      "stock/margarine": 90_000,
    });
  });
});

describe("lists side by side", () => {
  it("are two tables when the title of the breads repeats without an empty column between", async () => {
    const text = lines(
      "Cliente: Arco do Vale",
      "Entrega 11/03/2027",
      "Produto;Quantidade;Produto;Quantidade",
      "Pão francês;1700;Ciabatta;80",
      "Pão doce;150;Pão de queijo;120",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining(
        allApplied({
          "orders/arco/french-roll": 1_700,
          "orders/arco/sweet-bun": 150,
          "orders/arco/ciabatta": 80,
          "orders/arco/cheese-bread": 120,
        }),
      ),
    );
  });

  it.each([
    [
      "Cliente;Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;102;Pão francês;11/03/2027;1700",
      "Lua de Quintal;103;Ciabatta;11/03/2027;90",
    ],
    [
      "Cliente;Produto;Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;Pão francês;C-102;P-7;11/03/2027;1700",
      "Lua de Quintal;Ciabatta;C-103;P-9;11/03/2027;90",
    ],
  ])("are one table when only the names repeat: %s", async (...rows) => {
    const text = lines(...rows);
    expect(await read(text)).toEqual(
      expect.objectContaining(allApplied({ "orders/arco/french-roll": 1_700, "orders/lua/ciabatta": 90 })),
    );
  });

  it("share the customer and the delivery that stand before them", async () => {
    const text = lines(
      "Cliente;Entrega;Produto;Quantidade;Produto;Quantidade;Produto;Quantidade",
      "Arco do Vale;11/03/2027;Pão francês;1700;Pão doce;150;Ciabatta;80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        tables: ["recognized orders", "recognized orders", "recognized orders"],
        ...allApplied({
          "orders/arco/french-roll": 1_700,
          "orders/arco/sweet-bun": 150,
          "orders/arco/ciabatta": 80,
        }),
      }),
    );
  });

  it("ask apart when they share the customer", async () => {
    const text = lines(
      "Pedidos em dúzias, entrega 11/03/2027",
      "Cliente;Produto;Quantidade;Produto;Quantidade",
      "Lua de Quintal;Ciabatta;8;Pão doce;10",
    );
    expect((await read(text)).questions).toEqual(["meaning/file/2/0", "meaning/file/2/3"]);
  });

  it("do not share the customer across an empty column", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente;Produto;Quantidade;;Produto;Preço de venda",
      "Lua de Quintal;Ciabatta;80;;Pão doce;0,80",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining(allApplied({ "orders/lua/ciabatta": 80, "sale-prices/sweet-bun": 80 })),
    );
  });

  it("refuses the same bread twice in a row, also when both numbers are equal", async () => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente;Pão francês;Pão francês",
      "Arco do Vale;900;900",
      "Lua de Quintal;450;500",
    );
    expect(await read(text)).toEqual(
      expect.objectContaining({
        changes: {},
        leftOut: ["conflict 3", "conflict 3", "conflict 4", "conflict 4"],
      }),
    );
  });
});

describe("a number in merged cells", () => {
  const mergedBelow = async (firstRow: number, columns: readonly number[], ...rows: string[]) => {
    const [sheet] = await sheetsIn(lines(...rows));
    if (!sheet) throw new Error("no sheet");
    const first = sheet.rows.find(({ number }) => number === firstRow);
    for (const column of columns) {
      const cell = first?.cells[column];
      if (cell) cell.mergedFrom = firstRow;
      for (const row of sheet.rows.filter(({ number }) => number > firstRow)) row.cells[column] = cell;
    }
    return planWith([sheet], await untouchedSource(WEDNESDAY_BAKE));
  };

  it("is not given to every bread, nor to the first one", async () => {
    const plan = await mergedBelow(
      2,
      [3],
      "Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;Pão francês;11/03/2027;1800",
      "Arco do Vale;Mini francês;11/03/2027;",
      "Arco do Vale;Ciabatta;11/03/2027;",
    );
    expect(summaryOf(plan)).toEqual(
      expect.objectContaining({
        tables: ["recognized orders"],
        ...allApplied({}),
        leftOut: ["merged-number 2", "merged-number 3", "merged-number 4"],
      }),
    );
  });

  it("is one order when the whole line is written in two merged rows", async () => {
    const plan = await mergedBelow(
      2,
      [0, 1, 2, 3],
      "Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;Pão francês;11/03/2027;1800",
      "merged;merged;merged;merged",
    );
    expect(newValues(plan)).toEqual({ "orders/arco/french-roll": 1_800 });
    expect(summaryOf(plan).leftOut).toEqual(["repeated 3"]);
  });

  it("is refused when only the customer is merged with it", async () => {
    const plan = await mergedBelow(
      2,
      [0, 3],
      "Cliente;Produto;Entrega;Quantidade",
      "Arco do Vale;Pão francês;11/03/2027;1800",
      ";Ciabatta;11/03/2027;",
    );
    expect(summaryOf(plan)).toEqual(
      expect.objectContaining({ changes: {}, leftOut: ["merged-number 2", "merged-number 3"] }),
    );
  });

  it("is still one price for several breads", async () => {
    const plan = await mergedBelow(2, [1], "Produto;Preço de venda", "Pão francês;0,90", "Ciabatta;", "Pão doce;");
    expect(summaryOf(plan)).toEqual(
      expect.objectContaining(
        allApplied({ "sale-prices/french-roll": 90, "sale-prices/ciabatta": 90, "sale-prices/sweet-bun": 90 }),
      ),
    );
  });
});

describe("two columns with the same title", () => {
  it("are told apart by their letters", async () => {
    const text = "Cliente;Produto;Entrega;Quantidade;Quantidade\nArco do Vale;Ciabatta;11/03/2027;20;30";
    const { questions } = await planFor(text);
    expect(questions).toMatchObject([
      {
        options: [
          { title: "Quantidade", letters: "D" },
          { title: "Quantidade", letters: "E" },
        ],
      },
    ]);
  });
});

describe("a long list with a different document in every row", () => {
  it("still knows the titles below thousands of other texts", async () => {
    const titles = Array.from({ length: 6_000 }, (_, index) => `Loja ${index};;;`);
    const text = lines(...titles, "Cliente;Produto;Entrega;Quantidade", "Arco do Vale;Ciabatta;11/03/2027;20");
    expect(await read(text)).toEqual(expect.objectContaining(allApplied({ "orders/arco/ciabatta": 20 })));
  });

  it("still knows the names after thousands of other texts", async () => {
    const rows = Array.from({ length: 6_000 }, (_, index) => `PV-${index};Arco do Vale;Ciabatta;11/03/2027;20`);
    const plan = await planFor(lines("Ref;Cliente;Produto;Entrega;Quantidade", ...rows));
    expect(summaryOf(plan).tables).toEqual(["recognized orders"]);
  });
});
