import { describe, expect, it } from "vitest";
import type { IsoDate } from "@/domain/calendar";
import {
  newValues,
  planFor,
  planWith,
  SATURDAY_BAKE,
  sheetsIn,
  summaryOf,
  untouchedSource,
  WEDNESDAY_BAKE,
} from "./test-bakery";

type Outcome = { tables?: string[]; changes?: Record<string, number>; questions?: string[]; leftOut?: string[] };

const lines = (...rows: string[]) => rows.join("\n");

async function check(text: string, bake: IsoDate, { tables, ...expected }: Outcome) {
  const plan = await planFor(text, { bake });
  const { tables: found, changes, leftOut } = summaryOf(plan);
  const questions = plan.questions.map(({ id }) => id);
  expect({ changes, questions, leftOut }).toEqual({ changes: {}, questions: [], leftOut: [], ...expected });
  expect(found).toEqual(tables ?? found.map(() => expect.stringMatching(/^recognized/)));
}

describe("what the file says around its tables", () => {
  it.each<[string, string, Outcome]>([
    [
      "the week form of one customer",
      lines("Arco do Vale - semana 08/03 a 13/03", "Produto;qui;sex;sáb", "Pão francês;1700;1800;1900"),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 3", "other-bake 3"] },
    ],
    [
      "the week form of a customer with the word order",
      lines("Weekly order - Arco do Vale", "Product;Thu;Fri;Sat", "French roll;1700;1800;1900"),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 3", "other-bake 3"] },
    ],
    [
      "the week forms of two customers side by side",
      lines(
        "Pedidos semana 08/03 a 13/03/2027",
        ";Arco do Vale;;Lua de Quintal;",
        "Produto;qui;sex;qui;sex",
        "Pão francês;1700;1800;900;",
        "Ciabatta;20;30;;",
      ),
      {
        changes: { "orders/arco/french-roll": 1_700, "orders/arco/ciabatta": 20 },
        leftOut: ["other-bake 4", "other-bake 5"],
      },
    ],
    [
      "a count whose old date is in a row of four cells",
      lines(
        "Contagem de estoque",
        "Data:;05/01/2027;Responsável:;João",
        "Ingrediente;Saldo (kg)",
        "Farinha de trigo;900",
        "Sal;40",
      ),
      { questions: ["stated-day/stock/file/05/01/2027"] },
    ],
    [
      "a plan whose other week is in its own cells",
      lines(
        "Plano de produção;;;;",
        "Semana;22/03/2027;a;27/03/2027;",
        "Produto;seg;ter;qua;qui;sex;sáb",
        "Pão francês;3100;3000;3050;3900;4100;5200",
      ),
      { questions: ["stated-day/plan/file/22/03/2027 a 27/03/2027"], leftOut: ["other-week 4"] },
    ],
    [
      "a second list whose date is the last of four cells",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Pão francês",
        "Arco do Vale;1700",
        "Rota 2;saída 05:00;Entrega;12/03/2027",
        "Cliente;Pão francês",
        "Lua de Quintal;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 6"] },
    ],
    [
      "the lists of two days side by side",
      lines(
        "Entrega 11/03/2027;;;;Entrega 12/03/2027;;",
        "Cliente;Produto;Quantidade;;Cliente;Produto;Quantidade",
        "Arco do Vale;Pão francês;1700;;Lua de Quintal;Pão francês;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 3"] },
    ],
    [
      "the breads of two days side by side",
      lines(
        ";Entrega 11/03;;Entrega 12/03;",
        "Cliente;Pão francês;Ciabatta;Pão francês;Ciabatta",
        "Arco do Vale;1700;;;30",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 3"] },
    ],
    [
      "the lists of two weekdays side by side",
      lines(
        "Quinta 11/03/2027;;;Sexta 12/03/2027;",
        "Cliente;Pão francês;;Cliente;Pão francês",
        "Arco do Vale;1700;;Lua de Quintal;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 3"] },
    ],
    [
      "the plan of the next week",
      lines("Plano da próxima semana", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { questions: ["stated-day/plan/file/Plano da próxima semana"] },
    ],
    [
      "orders of the next week",
      lines("Pedidos da próxima semana", "Cliente;Produto;qua;qui;sex", "Arco do Vale;Pão francês;850;1500;1600"),
      { questions: ["stated-day/orders/file/Pedidos da próxima semana"], leftOut: ["other-bake 3", "other-bake 3"] },
    ],
    [
      "a plan with the last day of its week",
      lines(
        "Production plan - week ending 3/13/2027",
        "Product;Mon;Tue;Wed;Thu;Fri;Sat",
        "French roll;3100;3000;3050;3900;4100;5200",
      ),
      {
        changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 },
        leftOut: ["other-week 3", "other-week 3", "other-week 3", "other-week 3"],
      },
    ],
    [
      "another week above a print date",
      lines(
        "Pedidos da semana de 15/03/2027",
        "Impresso em 10/03/2027",
        "Cliente;Produto;qua;qui;sex",
        "Arco do Vale;Pão francês;850;1500;1600",
      ),
      { questions: ["stated-day/orders/file/15/03/2027/10/03/2027"], leftOut: ["other-bake 4", "other-bake 4"] },
    ],
    [
      "two weeks in one plan",
      lines(
        "Produto;sex;sáb",
        "Semana 12/03 a 13/03/2027;;",
        "Pão francês;4100;5200",
        "Semana 22/03 a 27/03/2027;;",
        "Ciabatta;240;250",
      ),
      {
        changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 },
        leftOut: ["other-week 5", "other-week 5"],
      },
    ],
    [
      "another week with a revision date",
      lines(
        "Semana 22/03 a 27/03/2027 (rev. 10/03/2027)",
        "Produto;seg;ter;qua;qui;sex;sáb",
        "Pão francês;3100;3000;3050;3900;4100;5200",
      ),
      { questions: ["stated-day/plan/file/22/03 a 27/03/2027/10/03/2027"], leftOut: ["other-week 3"] },
    ],
    [
      "a column with the week of each order",
      lines(
        "Cliente;Produto;Semana;qui;sex",
        "Arco do Vale;Pão francês;08/03 a 13/03;1700;1600",
        "Lua de Quintal;Pão francês;15/03 a 20/03;800;700",
      ),
      {
        changes: { "orders/arco/french-roll": 1_700 },
        questions: ["stated-day/orders/file/15/03 a 20/03"],
        leftOut: ["other-bake 2", "other-bake 3"],
      },
    ],
    [
      "a count with an old date in the title of its column",
      lines("Ingrediente;Saldo em 28/02/2027 (kg)", "Farinha de trigo;900", "Sal;40"),
      { questions: ["stated-day/stock/file/28/02/2027"] },
    ],
    [
      "a count with an old short date in the title of its column",
      lines("Ingredient;Unit;Count 2/28", "Wheat flour;kg;900", "Salt;kg;40"),
      { questions: ["stated-day/stock/file/2/28"] },
    ],
    [
      "average sales by weekday",
      lines("Average sales by weekday", "Produto;seg;ter;qua;sex;sáb", "Pão francês;3100;3000;3050;4100;5200"),
      { tables: ["unsure"], questions: ["meaning/file/2/0"] },
    ],
    [
      "past production by weekday",
      lines("Produção realizada", "Produto;seg;ter;qua;sex;sáb", "Pão francês;3100;3000;3050;4100;5200"),
      { tables: ["unsure"], questions: ["meaning/file/2/0"] },
    ],
    [
      "a note with this delivery in a file of another day",
      lines(
        "Orders for delivery 2027-03-12;",
        "Customer;French roll",
        "Arco do Vale;1700",
        "Note: changes accepted until 2027-03-11;",
        "Lua de Quintal;800",
      ),
      { questions: ["stated-day/orders/file/2027-03-12"] },
    ],
    [
      "a note in the column of the notes",
      lines(
        "Entrega 12/03/2027",
        "Cliente;Pão francês;Obs",
        "Arco do Vale;1700;",
        ";;confirmar até 11/03",
        "Lua de Quintal;800;",
      ),
      { questions: ["stated-day/orders/file/12/03/2027"] },
    ],
    [
      "a payment note between the orders",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Pão francês",
        "Arco do Vale;1700",
        "Obs: pagamento em 12/03;",
        "Lua de Quintal;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700, "orders/lua/french-roll": 800 } },
    ],
    [
      "a day between the orders with its subtotal",
      lines(
        "Entrega 11/03/2027;;",
        "Cliente;Pão francês;Ciabatta",
        "Arco do Vale;1800;10",
        "Sexta 12/03;330;20",
        "Campo Sereno;330;20",
      ),
      {
        changes: { "orders/arco/french-roll": 1_800, "orders/arco/ciabatta": 10 },
        leftOut: ["other-bake 4", "other-bake 4", "other-bake 5", "other-bake 5"],
      },
    ],
    [
      "another week above its print date in a plan",
      lines(
        "Plano da semana de 15/03/2027 a 20/03/2027",
        "Emitido em 10/03/2027",
        "Produto;seg;ter;qua;qui;sex;sáb",
        "Pão francês;3100;3000;3050;3900;4100;5200",
      ),
      {
        changes: {
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-16/french-roll": 3_000,
          "plan/2027-03-17/french-roll": 3_050,
        },
        leftOut: ["other-week 4", "other-week 4", "other-week 4"],
      },
    ],
    [
      "a plan with only a print date",
      lines("Emitido em 10/03/2027", "Produto;seg;ter;qua;sex;sáb", "Pão francês;3100;3000;3050;4100;5200"),
      {
        changes: {
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-16/french-roll": 3_000,
          "plan/2027-03-17/french-roll": 3_050,
          "plan/2027-03-12/french-roll": 4_100,
          "plan/2027-03-13/french-roll": 5_200,
        },
      },
    ],
    [
      "the number of the week before its days",
      lines(
        "Semana 11 - 15/03 a 20/03",
        "Produto;seg;ter;qua;qui;sex;sáb",
        "Pão francês;3100;3000;3050;3900;4100;5200",
      ),
      {
        changes: {
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-16/french-roll": 3_000,
          "plan/2027-03-17/french-roll": 3_050,
        },
        leftOut: ["other-week 3", "other-week 3", "other-week 3"],
      },
    ],
    [
      "the number of the week before its first day",
      lines("Semana 11 - 15/03/2027", "Produto;seg;ter;qua;qui;sex;sáb", "Pão francês;3100;3000;3050;3900;4100;5200"),
      {
        changes: {
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-16/french-roll": 3_000,
          "plan/2027-03-17/french-roll": 3_050,
        },
        leftOut: ["other-week 3", "other-week 3", "other-week 3"],
      },
    ],
    [
      "a delivery with the date of the last orders",
      lines("Pedidos entrega 12/03/2027 (recebidos até 11/03/2027)", "Cliente;Pão francês", "Arco do Vale;1800"),
      { questions: ["stated-day/orders/file/12/03/2027/11/03/2027"] },
    ],
    [
      "a delivery with the month first",
      lines("Pedidos para entrega em 03/11", "Cliente;Pão francês", "Arco do Vale;1800"),
      { questions: ["stated-day/orders/file/03/11"] },
    ],
    [
      "a week in cells with labels",
      lines(
        "De:;15/03/2027;Até:;20/03/2027;;;",
        "Produto;seg;ter;qua;qui;sex;sáb",
        "Pão francês;3100;3000;3050;3900;4100;5200",
      ),
      {
        changes: {
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-16/french-roll": 3_000,
          "plan/2027-03-17/french-roll": 3_050,
        },
        leftOut: ["other-week 3", "other-week 3", "other-week 3"],
      },
    ],
    [
      "orders of a week in cells with labels",
      lines(
        "Semana de:;15/03/2027;até:;20/03/2027;;;;",
        "Cliente;Produto;seg;ter;qua;qui;sex;sáb",
        "Arco do Vale;Pão francês;900;800;850;1870;1000;1200",
      ),
      {
        questions: ["stated-day/orders/file/15/03/2027 até: 20/03/2027"],
        leftOut: ["other-bake 3", "other-bake 3", "other-bake 3", "other-bake 3", "other-bake 3"],
      },
    ],
    [
      "a print date in its own cell above a weekday",
      lines(
        "Emitido em:;10/03/2027;;;;;",
        "Produto;seg;ter;qua;qui;sex;sáb",
        "Pão francês;3100;3000;3050;3900;4100;5200",
      ),
      {
        changes: {
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-16/french-roll": 3_000,
          "plan/2027-03-17/french-roll": 3_050,
          "plan/2027-03-12/french-roll": 4_100,
          "plan/2027-03-13/french-roll": 5_200,
        },
        leftOut: ["other-week 3"],
      },
    ],
    [
      "a summary below a table",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Pão francês;Ciabatta",
        "Arco do Vale;1700;20",
        "Trilho Manso;;",
        ";;",
        "Produto;Quantidade;",
        "Pão francês;1700;",
        "Ciabatta;20;",
      ),
      {
        tables: ["recognized orders", "incomplete customer-or-date"],
        changes: { "orders/arco/french-roll": 1_700, "orders/arco/ciabatta": 20 },
      },
    ],
    [
      "the last rows of a form above the next one",
      lines(
        "Entrega 11/03/2027",
        "Cliente: Arco do Vale",
        "Produto;Quantidade",
        "Pão francês;1700",
        "Pão doce;100",
        "Ciabatta;a confirmar",
        "Cliente: Farol de Papel",
        "Entrega 11/03/2027",
        "Produto;Quantidade",
        "Pão doce;80",
      ),
      {
        changes: { "orders/arco/french-roll": 1_700, "orders/arco/sweet-bun": 100, "orders/farol/sweet-bun": 80 },
        leftOut: ["not-a-number 6"],
      },
    ],
    [
      "a form with its date below, after one with its date above",
      lines(
        "Cliente: Arco do Vale",
        "Entrega: 11/03/2027",
        "Produto;Quantidade",
        "Pão francês;1700",
        "",
        "Cliente: Farol de Papel",
        "Produto;Quantidade",
        "Ciabatta;80",
        "Entrega: 12/03/2027",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, questions: ["stated-day/orders/file/12/03/2027"] },
    ],
    [
      "forms with their dates below them",
      lines(
        "Cliente: Arco do Vale",
        "Produto;Quantidade",
        "Pão francês;1700",
        "Entrega: 11/03/2027",
        ";",
        "Cliente: Farol de Papel",
        "Produto;Quantidade",
        "Ciabatta;80",
        "Entrega: 12/03/2027",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, questions: ["stated-day/orders/file/12/03/2027"] },
    ],
    [
      "days without a year below a week of another year",
      lines("Semana 09/03/2026 a 14/03/2026", "Produto;12/03;13/03", "Pão francês;4100;3950"),
      { questions: ["stated-day/plan/file/09/03/2026 a 14/03/2026"] },
    ],
    [
      "full dates below the title of another year",
      lines("Tabela 2026", "Cliente;Produto;Entrega;Quantidade", "Arco do Vale;Pão francês;11/03/2027;1700"),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a week with the month first and its year",
      lines("Week of 03/08/2027", "Product;Fri;Sat", "French roll;4100;5200"),
      { changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 } },
    ],
    [
      "a week without a year that can be of last August",
      lines("Semana de 03/08", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { questions: ["stated-day/plan/file/03/08"] },
    ],
    [
      "a plan of this day with the month first",
      lines("Forecast 03/10/2027", "Product;Fri;Sat", "French roll;4100;5200"),
      { changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 } },
    ],
    [
      "a delivery in a file whose other date has the month first",
      lines("Delivery 03/11/2027", "Printed 02/28/2027", "Customer;French roll", "Arco do Vale;1700"),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a delivery with its year and the month first",
      lines("Delivery 03/11/2027", "Customer;French roll", "Arco do Vale;1700"),
      { questions: ["stated-day/orders/file/03/11/2027"] },
    ],
    [
      "orders of this day in words, above their delivery",
      lines("Pedidos de hoje", "Entrega 11/03/2027", "Cliente;Pão francês", "Arco do Vale;1700"),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "orders of this day only in words",
      lines("Pedidos de hoje", "Cliente;Pão francês", "Arco do Vale;1700"),
      { questions: ["stated-day/orders/file/Pedidos de hoje"] },
    ],
    [
      "the days with deliveries above a list by weekday",
      lines("Entregas de segunda a sexta", "Cliente;Produto;qua;qui;sex", "Arco do Vale;Pão francês;;1700;"),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a plan with one day that can be of this week or of the next one",
      lines("Plano 12/03/2027", "Produto;seg;ter;sex;sáb", "Pão francês;3100;3000;4100;5200"),
      { questions: ["stated-day/plan/file/12/03/2027"] },
    ],
    [
      "a plan that starts on its first day",
      lines("Plano a partir de 12/03/2027", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 } },
    ],
    [
      "a plan that was printed on the first day of this week",
      lines("Emitido em 08/03/2027", "Produto;seg;sex;sáb", "Pão francês;3100;4100;5200"),
      {
        changes: {
          "plan/2027-03-12/french-roll": 4_100,
          "plan/2027-03-13/french-roll": 5_200,
          "plan/2027-03-15/french-roll": 3_100,
        },
      },
    ],
    [
      "a week with its number and another year",
      lines("Semana 9/2026", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { questions: ["stated-day/plan/file/Semana 9/2026"] },
    ],
    [
      "a weekday with its number",
      lines("Entrega 11/03/2027", "Pedidos para a 6ª feira", "Cliente;Pão francês", "Arco do Vale;1700"),
      { questions: ["stated-day/orders/file/11/03/2027/Pedidos para a 6a feira"] },
    ],
    [
      "a weekday with a day of another week",
      lines("Quinta-feira 18", "Cliente;Produto;qui;sex", "Arco do Vale;Pão francês;1700;1600"),
      { questions: ["stated-day/orders/file/Quinta-feira 18"], leftOut: ["other-bake 3"] },
    ],
    [
      "a phone number that looks like a year",
      lines("Telefone: 2055-0100", "Entrega 11/03", "Cliente;Pão francês", "Arco do Vale;1700"),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "the delivery of one order in a column without a title",
      lines("Entrega 11/03/2027", "Cliente;Pão francês;", "Arco do Vale;1700;", "Lua de Quintal;800;entrega 12/03"),
      { changes: { "orders/arco/french-roll": 1_700 }, questions: ["stated-day/orders/file/11/03/2027/12/03"] },
    ],
    [
      "the delivery of one order in its note",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Pão francês;Obs",
        "Arco do Vale;1700;ligou em 08/03",
        "Lua de Quintal;800;entrega 12/03",
        "Campo Sereno;600;só no dia 13/03",
        "Usina Andaluz;500;pagamento 12/03",
        "Trilho Manso;400;fecha na sexta",
      ),
      {
        changes: {
          "orders/arco/french-roll": 1_700,
          "orders/usina/french-roll": 500,
          "orders/trilho/french-roll": 400,
        },
        questions: ["stated-day/orders/file/11/03/2027/12/03", "stated-day/orders/file/11/03/2027/13/03"],
      },
    ],
    [
      "the stock beside the count of a day",
      lines("Contagem 10/03/2027", "Ingrediente;Saldo (kg);10/03", "Sal;40;35", "Açúcar;60;50"),
      { questions: ["stated-day/stock/file/10/03/2027/10/03"] },
    ],
    [
      "the stock beside what came in on another day",
      lines("Ingrediente;Saldo (kg);Entrada 02/03", "Sal;40;5", "Açúcar;60;10"),
      { changes: { "stock/salt": 40_000, "stock/sugar": 60_000 } },
    ],
    [
      "the day on which each order was received",
      lines("Entrega 11/03/2027", "Cliente;Pão francês;Recebido em", "Arco do Vale;1700;08/03/2027"),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a day of the next week below the title of this one",
      lines("Semana 08/03 a 13/03", "Produto;12/03;15/03", "Pão francês;4100;3100"),
      { changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-15/french-roll": 3_100 } },
    ],
    [
      "a payment on the day of the delivery",
      lines("Vencimento: 11/03/2027", "Cliente;Pão francês", "Arco do Vale;1700"),
      { questions: ["stated-day/orders/file/11/03/2027"] },
    ],
    [
      "a plan that was printed long ago",
      lines("Emitido em 05/01/2027", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { questions: ["stated-day/plan/file/05/01/2027"] },
    ],
    [
      "a count that was printed long ago",
      lines("Impresso em 05/01/2027", "Ingrediente;Saldo (kg)", "Sal;40"),
      { questions: ["stated-day/stock/file/05/01/2027"] },
    ],
    [
      "two weeks above one plan",
      lines("Semana 08/03 a 13/03", "Semana 15/03 a 20/03", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { questions: ["stated-day/plan/file/08/03 a 13/03/15/03 a 20/03"] },
    ],
    [
      "orders below the title of another year",
      lines("Pedidos 2026", "Entrega 11/03", "Cliente;Produto;Quantidade", "Arco do Vale;Pão francês;1700"),
      { questions: ["stated-day/orders/file/Pedidos 2026"] },
    ],
    [
      "the unit of a list whose header comes again",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Pão francês",
        ";dz",
        "Arco do Vale;150",
        ";",
        "Cliente;Pão francês",
        "Lua de Quintal;70",
      ),
      { changes: { "orders/arco/french-roll": 1_800, "orders/lua/french-roll": 840 } },
    ],
  ])("is compared with the bake of a Wednesday: %s", (_, text, expected) => check(text, WEDNESDAY_BAKE, expected));

  it.each<[string, string, Outcome]>([
    [
      "the orders of one of two deliveries",
      lines("Pedidos de domingo", "Cliente;Pão francês", "Arco do Vale;1700"),
      { questions: ["stated-day/orders/file/Pedidos de domingo"] },
    ],
    [
      "the lists of both deliveries side by side",
      lines(
        "Entrega 14/03/2027;;;Entrega 15/03/2027;",
        "Cliente;Pão francês;;Cliente;Pão francês",
        "Arco do Vale;1700;;Arco do Vale;1600",
      ),
      { changes: { "orders/arco/french-roll": 3_300 } },
    ],
    [
      "a week that is over, above its print date",
      lines(
        "Pedidos da semana de 08/03/2027 a 14/03/2027",
        "Emitido em 13/03/2027",
        "Cliente;Produto;seg;ter;qua;qui;sex;sáb;dom",
        "Arco do Vale;Pão francês;900;800;850;870;1000;1200;1500",
      ),
      {
        leftOut: [
          "other-bake 4",
          "other-bake 4",
          "other-bake 4",
          "other-bake 4",
          "other-bake 4",
          "other-bake 4",
          "partial-run 4",
        ],
      },
    ],
    [
      "the number of the week of the first delivery",
      lines(
        "Pedidos semana 10 - 08/03 a 14/03",
        "Cliente;Produto;seg;ter;qua;qui;sex;sáb;dom",
        "Arco do Vale;Pão francês;900;800;850;870;1000;1200;1500",
      ),
      {
        leftOut: [
          "other-bake 3",
          "other-bake 3",
          "other-bake 3",
          "other-bake 3",
          "other-bake 3",
          "other-bake 3",
          "partial-run 3",
        ],
      },
    ],
  ])("is compared with the bake of a Saturday: %s", (_, text, expected) => check(text, SATURDAY_BAKE, expected));

  it("gives the year and the order of a date near another bake", async () => {
    const plan = (title: string) => lines(title, "Produto;qui;sex;sáb", "Pão francês;3900;4100;5200");
    await check(plan("Semana de 28/12/2026"), "2026-12-30", {
      changes: { "plan/2027-01-01/french-roll": 4_100, "plan/2027-01-02/french-roll": 5_200 },
      leftOut: ["other-week 3"],
    });
    await check(plan("Semana de 08/02/2027"), "2027-02-10", {
      changes: { "plan/2027-02-12/french-roll": 4_100, "plan/2027-02-13/french-roll": 5_200 },
      leftOut: ["other-week 3"],
    });
  });

  it("asks once about a stock whose only amounts are below the date of the count", async () => {
    const text = lines("Ingrediente;10/03/2027", "Sal;40 kg", "Açúcar;60 kg");
    const plan = await planFor(text, { answers: { "meaning/file/1/0": "stock/1" } });
    expect(plan.questions.map(({ id }) => id)).toEqual(["meaning/file/1/0"]);
    expect(summaryOf(plan).changes).toEqual({ "stock/salt": 40_000, "stock/sugar": 60_000 });
  });

  it("counts an order for one of two deliveries as a part of the bake", async () => {
    const answered = async (title: string) => {
      const text = lines(title, "Cliente;Pão francês", "Arco do Vale;1700");
      const [question] = (await planFor(text, { bake: SATURDAY_BAKE })).questions;
      const plan = await planFor(text, { bake: SATURDAY_BAKE, answers: { [question?.id ?? ""]: "yes" } });
      const { changes, leftOut } = summaryOf(plan);
      return { changes, leftOut };
    };
    expect(await answered("Pedidos de domingo")).toEqual({ changes: {}, leftOut: ["partial-run 3"] });
    expect(await answered("Vencimento: 15/03/2027")).toEqual({
      changes: { "orders/arco/french-roll": 1_700 },
      leftOut: [],
    });
  });

  it("leaves the sheets of the other days out when one sheet is of this bake", async () => {
    const orders = lines("Cliente;Pão francês", "Arco do Vale;1700");
    const [sheet] = await sheetsIn(orders);
    if (!sheet) throw new Error("no sheet");
    const days = ["09-03", "10-03", "11-03", "12-03"].map((name) => ({ ...sheet, name }));
    const plan = planWith(days, await untouchedSource(WEDNESDAY_BAKE));
    expect(plan.questions).toEqual([]);
    expect(newValues(plan)).toEqual({ "orders/arco/french-roll": 1_700 });
    expect(plan.leftOut.map(({ sheetName, reason }) => [sheetName, reason])).toEqual([
      ["09-03", "other-bake"],
      ["10-03", "other-bake"],
      ["12-03", "other-bake"],
    ]);
  });
});

describe("the rows between and around the tables", () => {
  it.each<[string, string, Outcome]>([
    [
      "a form with a phone number below its customer",
      lines(
        "Cliente;Arco do Vale",
        "Telefone;1155550100",
        "Entrega;11/03/2027",
        "Produto;Quantidade",
        "Pão francês;1700",
      ),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a form with two labels in one row",
      lines(
        "Cliente:;Arco do Vale;Entrega:;11/03/2027",
        "Telefone;1155550100;;",
        "Produto;Quantidade;;",
        "Pão francês;1700;;",
      ),
      { changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a form with an empty row below its customer",
      lines(
        "Cliente: Arco do Vale",
        "Entrega: 11/03/2027",
        "Produto;Quantidade",
        "Pão francês;1700",
        "Cliente: Farol de Papel",
        ";",
        "Entrega: 11/03/2027",
        "Produto;Quantidade",
        "Pão doce;80",
      ),
      { changes: { "orders/arco/french-roll": 1_700, "orders/farol/sweet-bun": 80 } },
    ],
    [
      "a form with a number beside its customer",
      lines(
        "Cliente: Arco do Vale",
        "Entrega: 11/03/2027",
        "Produto;Quantidade",
        "Pão francês;1700",
        "Cliente: Farol de Papel;4512",
        "Entrega: 12/03/2027",
        "Produto;Quantidade",
        "Pão doce;80",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 8"] },
    ],
    [
      "a last ingredient without a number",
      lines(
        "Ingrediente;Saldo (kg)",
        "Farinha de trigo;1700",
        "Sal;a contar",
        "Entrega;Cliente;Pão francês",
        "11/03/2027;Arco do Vale;1700",
      ),
      { changes: { "stock/wheat-flour": 1_700_000, "orders/arco/french-roll": 1_700 }, leftOut: ["not-a-number 3"] },
    ],
    [
      "a header that comes again below the orders of a day",
      lines(
        "Sexta 12/03;;",
        "Cliente;Produto;Quantidade",
        "Campo Sereno;Pão francês;330",
        "Quinta 11/03;;",
        "Arco do Vale;Pão francês;1700",
        "Cliente;Produto;Quantidade",
        "Lua de Quintal;Pão francês;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700, "orders/lua/french-roll": 800 }, leftOut: ["other-bake 3"] },
    ],
    [
      "the headers of two days that come again",
      lines(
        "Entrega 11/03/2027;;;Entrega 12/03/2027;",
        "Cliente;Pão francês;;Cliente;Pão francês",
        "Arco do Vale;1700;;Lua de Quintal;800",
        "Cliente;Pão francês;;Cliente;Pão francês",
        "Campo Sereno;330;;Farol de Papel;120",
      ),
      {
        changes: { "orders/arco/french-roll": 1_700, "orders/campo/french-roll": 330 },
        leftOut: ["other-bake 3", "other-bake 5"],
      },
    ],
    [
      "a date that stands over the second of two counts",
      lines(
        "Contagem;;;05/01/2027;",
        "Ingrediente;Saldo (kg);;Ingrediente;Saldo (kg)",
        "Farinha de trigo;1700;;Sal;40",
      ),
      { questions: ["stated-day/stock/file/05/01/2027"] },
    ],
    [
      "a date that stands over the second of two lists",
      lines(
        "Rota 1;;;Entrega 11/03/2027;",
        "Cliente;Pão francês;;Cliente;Pão francês",
        "Arco do Vale;1700;;Lua de Quintal;800",
      ),
      { changes: { "orders/lua/french-roll": 800 }, questions: ["stated-day/orders/file/11/03/2027"] },
    ],
    [
      "a unit that belongs to the table above",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Pão francês",
        ";dz",
        "Arco do Vale;150",
        "Cliente;Ciabatta",
        "Lua de Quintal;80",
      ),
      { changes: { "orders/arco/french-roll": 1_800, "orders/lua/ciabatta": 80 } },
    ],
    [
      "a unit in the title of all the tables",
      lines(
        "Pedidos em dúzias, entrega 11/03/2027",
        "Cliente;Pão francês",
        "Arco do Vale;150",
        ";",
        "Cliente;Pão francês",
        "Lua de Quintal;70",
      ),
      { tables: ["unsure", "unsure"], questions: ["meaning/file/2/0", "meaning/file/5/0"] },
    ],
    [
      "past sales in the title of all the tables",
      lines(
        "Vendas da semana",
        "Produto;sex;sáb",
        "Pão francês;4100;5200",
        ";;",
        "Produto;sex;sáb",
        "Ciabatta;270;300",
      ),
      { tables: ["unsure", "unsure"], questions: ["meaning/file/2/0", "meaning/file/5/0"] },
    ],
    [
      "past sales in a note below the table",
      lines("Produto;sex;sáb", "Pão francês;4100;5200", "Vendas médias das últimas semanas;;"),
      { tables: ["unsure"], questions: ["meaning/file/1/0"] },
    ],
    [
      "a plan that was made from the sales",
      lines("Plano com base nas vendas", "Produto;sex;sáb", "Pão francês;4100;5200"),
      { changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 } },
    ],
    [
      "the next week with its dates",
      lines("Próxima semana: 15/03/2027 a 20/03/2027", "Produto;seg;ter", "Pão francês;3100;3000"),
      { changes: { "plan/2027-03-15/french-roll": 3_100, "plan/2027-03-16/french-roll": 3_000 } },
    ],
    [
      "a day between the orders with the label of its column",
      lines(
        "Entrega 11/03/2027;;",
        "Cliente;Produto;Quantidade",
        "Arco do Vale;Pão francês;1700",
        "Ship date: 2027-03-12;;",
        "Lua de Quintal;Pão francês;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, leftOut: ["other-bake 5"] },
    ],
    [
      "a customer with a slip above its week",
      lines("Arco do Valle", "Produto;qui;sex", "Pão francês;1700;1800"),
      { tables: ["unsure"], questions: ["meaning/file/2/0"] },
    ],
    [
      "a long title with the name of a customer",
      lines("Planilha de pães do Arco do Vale para a loja do centro", "Produto;qui;sex", "Pão francês;1700;1800"),
      { tables: ["unsure"], questions: ["meaning/file/2/0"] },
    ],
    [
      "orders whose header is damaged",
      lines(
        "3 sacos;Produto;",
        "Arco do Vale;Pão francês;1500",
        ";Pão doce;80",
        "Lua de Quintal;Pão francês;Pão francês integral",
        ";Pão doce;70",
      ),
      { tables: ["incomplete customer-or-date"] },
    ],
  ])("belong to the right one: %s", (_, text, expected) => check(text, WEDNESDAY_BAKE, expected));
});

describe("orders with a number and a date of their own", () => {
  const ordersOf = (first: number, second: number, ...titles: string[]) =>
    lines(
      ...titles,
      "Produto;Quantidade",
      "Cliente: Arco do Vale;Pedido 1001 - entrega 14/03/2027",
      `Ciabatta;${first}`,
      "Cliente: Arco do Vale;Pedido 1002 - entrega 15/03/2027",
      `Ciabatta;${second}`,
    );

  it.each<[string, string, IsoDate, Outcome]>([
    ["two days", ordersOf(10, 20), SATURDAY_BAKE, { changes: { "orders/arco/ciabatta": 30 } }],
    [
      "two days with the same number, below both dates",
      ordersOf(20, 20, "Entrega domingo 14/03/2027", "Entrega segunda 15/03/2027"),
      SATURDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 40 } },
    ],
    [
      "two days with the same number, below one title",
      ordersOf(20, 20, "Pedidos - entregas de 14/03/2027 e 15/03/2027"),
      SATURDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 40 } },
    ],
    [
      "the day of the order and not of its delivery",
      lines(
        "Entrega 12/03/2027",
        "Produto;Quantidade",
        "Cliente: Arco do Vale;Pedido 1002 de 11/03/2027",
        "Ciabatta;20",
      ),
      WEDNESDAY_BAKE,
      { questions: ["stated-day/orders/file/12/03/2027"] },
    ],
    [
      "the day of the title for the order without a date",
      lines(
        "Entrega 12/03/2027",
        "Produto;Quantidade",
        "Cliente: Arco do Vale;Pedido 1001 - entrega 11/03/2027",
        "Ciabatta;20",
        "Cliente: Lua de Quintal;Pedido 1002",
        "Ciabatta;30",
      ),
      WEDNESDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 20 }, leftOut: ["other-bake 6"] },
    ],
    [
      "the day of the title when the date is the one of the order",
      lines(
        "Entrega 11/03/2027",
        "Produto;Quantidade",
        "Cliente: Arco do Vale;Pedido 1001 de 09/03/2027 - entrega 08:00",
        "Ciabatta;20",
      ),
      WEDNESDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 20 } },
    ],
    ...[
      "Pedidos 1002 a 1010 - entrega 12/03/2027",
      "Pedidos da tarde - entrega 12/03/2027",
      "Entrega sexta 12/03/2027 - 06:30",
    ].map((heading): [string, string, IsoDate, Outcome] => [
      `the day of the heading for all its customers, ${heading}`,
      lines(
        "Entrega 11/03/2027",
        "Produto;Quantidade",
        "Cliente: Arco do Vale",
        "Ciabatta;20",
        heading,
        "Cliente: Lua de Quintal",
        "Ciabatta;30",
        "Cliente: Trilho Manso",
        "Ciabatta;40",
      ),
      WEDNESDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 20 }, questions: ["stated-day/orders/file/11/03/2027/12/03/2027"] },
    ]),
    [
      "the day of the title after a note below an order",
      lines(
        "Entrega 12/03/2027",
        "Produto;Quantidade",
        "Cliente: Arco do Vale;Pedido 1001 - entrega 11/03/2027",
        "Ciabatta;20",
        "Impresso em 10/03/2027",
        "Cliente: Lua de Quintal",
        "Ciabatta;30",
      ),
      WEDNESDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 20 }, questions: ["stated-day/orders/file/12/03/2027"] },
    ],
    [
      "the day of the route for all its customers",
      lines(
        "Entrega 11/03/2027",
        "Produto;Quantidade",
        "Cliente: Arco do Vale",
        "Ciabatta;20",
        "Rota 2 - entrega 12/03/2027",
        "Cliente: Lua de Quintal;Pedido 1002 de 09/03/2027",
        "Ciabatta;30",
        "Cliente: Trilho Manso;Pedido 1003 de 09/03/2027",
        "Ciabatta;40",
      ),
      WEDNESDAY_BAKE,
      {
        changes: { "orders/arco/ciabatta": 20 },
        questions: ["stated-day/orders/file/11/03/2027/12/03/2027"],
      },
    ],
    ...["Data de entrega: 12/03/2027", "Pedidos adiados para 12/03/2027", "Entrega sexta-feira 12/03/2027"].map(
      (footer): [string, string, IsoDate, Outcome] => [
        `the days above and below every customer, ${footer}`,
        lines(
          "Entrega 11/03/2027",
          "Produto;Quantidade",
          "Cliente: Arco do Vale;Pedido 1001 de 09/03/2027",
          "Ciabatta;20",
          "Cliente: Lua de Quintal",
          "Ciabatta;30",
          "Cliente: Trilho Manso",
          "Ciabatta;40",
          footer,
        ),
        WEDNESDAY_BAKE,
        { questions: ["stated-day/orders/file/11/03/2027/12/03/2027"] },
      ],
    ),
    [
      "the only day of the file, below every customer",
      lines("Produto;Quantidade", "Arco do Vale", "Ciabatta;20", "Lua de Quintal", "Ciabatta;30", "Entrega 11/03/2027"),
      WEDNESDAY_BAKE,
      { changes: { "orders/arco/ciabatta": 20, "orders/lua/ciabatta": 30 } },
    ],
    [
      "orders with their own day, not the one below the list",
      lines(
        "Produto;Quantidade",
        "Cliente: Arco do Vale;Pedido 1001 - entrega 14/03/2027",
        "Ciabatta;20",
        "Cliente: Lua de Quintal;Pedido 1002 - entrega 14/03/2027",
        "Ciabatta;30",
        "Próxima entrega: 15/03/2027",
      ),
      SATURDAY_BAKE,
      { leftOut: ["partial-run 3", "partial-run 5"] },
    ],
    [
      "routes, each with a question about its own day",
      ordersOf(10, 20).replaceAll(/Pedido \d+/g, "Rota 2"),
      SATURDAY_BAKE,
      { questions: ["stated-day/orders/file/14/03/2027", "stated-day/orders/file/15/03/2027"] },
    ],
  ])("keep their own day: %s", (_, text, bake, expected) => check(text, bake, expected));
});

describe("a period or a competitor in a title", () => {
  const count = ["Insumo;Un;Saldo", "Farinha de trigo;kg;1400"];
  const counted = { "stock/wheat-flour": 1_400_000 };
  const orders = ["Cliente;Produto;Quantidade", "Arco do Vale;Pão francês;1800"];
  const ordered = { "orders/arco/french-roll": 1_800 };
  const prices = ["Produto;Preço de venda", "Pão francês;0,50", "Pão de forma;5,10"];
  const priced = { "sale-prices/french-roll": 50, "sale-prices/white-loaf": 510 };
  const plan = ["Produto;sex;sáb", "Pão francês;4100;5200"];
  const planned = { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 };
  const asksAboutPrices = { tables: ["unsure"], questions: ["meaning/file/2/0"] };

  it.each<[string, readonly string[], Outcome]>([
    ["Inventário 02/2027", count, { questions: ["stated-day/stock/file/Inventário 02/2027"] }],
    ["Inventário 03/2027", count, { changes: counted }],
    ["Entrega 11/03/2027 - Pedido 12/2027", orders, { changes: ordered }],
    ["Entrega 11/03/2027;Pedido 12/2027", orders, { changes: ordered }],
    ["Entrega 11/03/2027;Tabela atualizada em fevereiro", orders, { changes: ordered }],
    ["Entrega 11/03/2027;Pedidos até 10/03/2027 às 16h", orders, { changes: ordered }],
    ["Pedidos até 10/03/2027 às 16h", orders, { questions: ["stated-day/orders/file/10/03/2027"] }],
    ["Tabela válida até 31/12/2026", prices, asksAboutPrices],
    ["Tabela de 01/12/2026 a 31/12/2026", prices, asksAboutPrices],
    ["Histórico de preços", prices, asksAboutPrices],
    ["Preços da concorrência", prices, asksAboutPrices],
    ["Tabela válida até 31/12/2027", prices, { changes: priced }],
    ["Tabela válida até 31/12", prices, { changes: priced }],
    ["Prices valid until 4/3/2027", prices, { changes: priced }],
    ["Prices valid until 3/4/2026", prices, asksAboutPrices],
    ["Contagem 10/03/2027;Padaria Nove de Julho", count, { changes: counted }],
    ["Contagem 10/03/2027;Estoque Rio de Janeiro", count, { changes: counted }],
    [
      "Contagem semana passada - Rua das Flores",
      count,
      { questions: ["stated-day/stock/file/Contagem semana passada - Rua das Flores"] },
    ],
    ["Preços válidos até a próxima tabela;Data: 15/02/2027", prices, { changes: priced }],
    ["Contagem semana 10/2027", count, { changes: counted }],
    ["FO-EST-01 Rev. 02/2027;Data da contagem: 10/03/2027", count, { changes: counted }],
    ["Controle de estoque - Rev. 02/2027", count, { changes: counted }],
    ["Competência: 02/2027", count, { questions: ["stated-day/stock/file/Competência: 02/2027"] }],
    ["02/2027", count, { questions: ["stated-day/stock/file/02/2027"] }],
    ["Plano com base na média de vendas", plan, { changes: planned }],
    ["Plano de produção com base nas vendas das últimas semanas", plan, { changes: planned }],
    ["Production plan;Based on the average of the last 4 weeks", plan, { changes: planned }],
    ["Plano semanal de produção (base fevereiro)", plan, { changes: planned }],
    ["Média das últimas 4 semanas", plan, { questions: ["stated-day/plan/file/Média das últimas 4 semanas"] }],
    ["Entrega 11/03/2027;Pedidos fixos desde agosto", orders, { changes: ordered }],
    ["Entrega 11/03/2027;Pedidos fixos a partir de fevereiro", orders, { changes: ordered }],
    [
      "Entrega 11/03/2027;Pedidos fixos a partir de abril",
      orders,
      { questions: ["stated-day/orders/file/Pedidos fixos a partir de abril"] },
    ],
    [
      "Relatório de custos;Período: 01/02/2027 a 28/02/2027",
      ["Insumo;Custo (R$/kg)", "Farinha de trigo;4,10"],
      { changes: { "pack-prices/wheat-flour": 10_250 } },
    ],
    [
      "Relatório de compras;De: 01/02/2027;Até: 28/02/2027",
      ["Insumo;Custo (R$/kg)", "Farinha de trigo;4,10"],
      { changes: { "pack-prices/wheat-flour": 10_250 } },
    ],
    [
      "Custos válidos até 28/02/2027",
      ["Insumo;Custo (R$/kg)", "Farinha de trigo;4,10"],
      { tables: ["unsure"], questions: ["meaning/file/2/0"] },
    ],
    ["Contagem 10/03/2027;Inventário nº 12/2027", count, { changes: counted }],
    ["Contagem 10/03/2027;Checked by: April", count, { changes: counted }],
    ["Entrega 11/03/2027;Pedido fixo - janeiro a junho", orders, { changes: ordered }],
    ["Entrega 11/03/2027;Cardápio válido até junho", orders, { changes: ordered }],
    ["Tabela vigente desde 01/08/2026", prices, { changes: priced }],
    ["Preços de vendas", prices, { changes: priced }],
  ])("is compared with the table: %s", (title, table, expected) =>
    check(lines(title, ...table), WEDNESDAY_BAKE, expected),
  );
});

describe("a lower list whose title has only a month", () => {
  it.each<[string, readonly string[], readonly string[], string]>([
    [
      "Plano da semana 22/03/2027 a 27/03/2027",
      ["Produto;sex;sáb", "Pão francês;4100;5200"],
      ["Produto;sex;sáb", "Pão doce;410;520"],
      "stated-day/plan/file/22/03/2027 a 27/03/2027",
    ],
    [
      "Contagem 10/02/2027",
      ["Insumo;Saldo (kg)", "Farinha de trigo;1400"],
      ["Insumo;Saldo (kg)", "Sal;60"],
      "stated-day/stock/file/10/02/2027",
    ],
  ])("still has the day of the title above: %s", async (title, first, second, question) => {
    for (const lower of ["Linha doce - março", "Linha doce 03/2027"]) {
      const text = lines(title, ...first, lower, ...second);
      const { changes, questions } = summaryOf(await planFor(text));
      expect({ changes, questions }).toEqual({ changes: {}, questions: ["stated-day"] });
      expect((await planFor(text)).questions.map(({ id }) => id)).toEqual([question]);
    }
  });

  it("does not turn the list of another day into a question", async () => {
    const text = lines(
      "Pedidos de março - Entrega 11/03/2027",
      "Cliente;Produto;Quantidade",
      "Arco do Vale;Ciabatta;20",
      "Pedidos de março;Entrega 12/03/2027",
      "Cliente;Produto;Quantidade",
      "Arco do Vale;Ciabatta;30",
    );
    await check(text, WEDNESDAY_BAKE, { changes: { "orders/arco/ciabatta": 20 }, leftOut: ["other-bake 6"] });
  });
});

describe("a size, a count or a total beside a name", () => {
  it.each<[string, string, Outcome]>([
    [
      "a pack of another size",
      lines("Descrição;Apresentação;Preço", "Farinha de trigo;Saco 50 kg;170,00", "Açúcar;Saco 25 kg;90,00"),
      { changes: { "pack-prices/sugar": 9_000 }, leftOut: ["other-pack 2"] },
    ],
    [
      "a pack of another size, titled",
      lines("Ingrediente;Embalagem;Preço da embalagem", "Farinha de trigo;Saco 50 kg;170,00", "Açúcar;25 kg;90,00"),
      { changes: { "pack-prices/sugar": 9_000 }, leftOut: ["other-pack 2"] },
    ],
    [
      "hundreds in the name",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Produto;Quantidade",
        "Arco do Vale;Pão de hot dog (cento);2",
        "Arco do Vale;Pão francês;1700",
      ),
      { changes: { "orders/arco/french-roll": 1_700 }, questions: ["name/product/pao de hot dog cento"] },
    ],
    ...[
      "Vlr. Custo",
      "Vlr. Unit. Custo",
      "Custo (vlr. unit.)",
      "Valor Unit. Custo",
      "Vlr. Unit. Total",
      "V. Unit. Cost",
    ].map((title): [string, string, Outcome] => [
      `a number that is not a sale price, ${title}`,
      lines(`Produto;${title}`, "Pão francês;0,30", "Pão de forma;3,10"),
      { tables: ["incomplete amount"] },
    ]),
    ...["Vlr. Unit.", "Vl. Unitário", "Valor Unit.", "Vlr. Unit. Venda"].map((title): [string, string, Outcome] => [
      `a sale price, ${title}`,
      lines(`Produto;${title}`, "Pão francês;0,50", "Pão de forma;5,10"),
      { changes: { "sale-prices/french-roll": 50, "sale-prices/white-loaf": 510 } },
    ]),
    ...["Preço Custo", "Valor Unit. Custo", "Preço de custo"].map((title): [string, string, Outcome] => [
      `a cost of one pack beside a value, ${title}`,
      lines(`Insumo;Compras (sacos);${title};Valor`, "Farinha de trigo;2;120,50;241,00", "Sal;2;31,20;62,40"),
      { tables: ["unsure"], questions: ["meaning/file/1/0"] },
    ]),
    [
      "a price beside its cost per kilogram",
      lines("Insumo;Preço do saco;Custo por kg", "Farinha de trigo;102,50;4,10", "Sal;31,20;1,25"),
      { changes: { "pack-prices/wheat-flour": 10_250, "pack-prices/salt": 3_120 } },
    ],
    [
      "a customer with an abbreviation of a price",
      lines("Entrega 11/03/2027", "Produto;Arco do Vale;Trilho Manso - Vl. Nova", "Pão francês;1800;150"),
      { changes: { "orders/arco/french-roll": 1_800 }, questions: ["name/customer/trilho manso vl nova"] },
    ],
    [
      "the average beside the number",
      lines("Entrega 11/03/2027", "Cliente;Produto;Média semanal;Quantidade", "Arco do Vale;Pão francês;1700;1800"),
      { changes: { "orders/arco/french-roll": 1_800 } },
    ],
    [
      "the average beside the breads",
      lines("Entrega 11/03/2027", "Cliente;Pão francês;Pão doce;Média semanal", "Arco do Vale;1700;200;1500"),
      {
        changes: { "orders/arco/french-roll": 1_700, "orders/arco/sweet-bun": 200 },
        leftOut: ["unknown-name 3"],
      },
    ],
    [
      "the unit of each bread of a table across",
      lines("Entrega 11/03/2027", "Cliente;Pão francês (un);Pão doce (un)", "Arco do Vale;1800;200"),
      { changes: { "orders/arco/french-roll": 1_800, "orders/arco/sweet-bun": 200 } },
    ],
    [
      "kilograms of a bread",
      lines("Entrega 11/03/2027", "Cliente;Produto;Quantidade", "Arco do Vale;Pão francês (kg);90"),
      { changes: { "orders/arco/french-roll": 1_800 } },
    ],
    [
      "kilograms of every ingredient",
      lines("Contagem 10/03/2027", "Insumo;Saldo", "Farinha de trigo (kg);1700", "Sal (kg);50"),
      { tables: ["unsure"], questions: ["meaning/file/2/0"] },
    ],
    [
      "the price of a unit, abbreviated",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Produto;Qtd;Vlr. Unit.;Vlr. Total",
        "Arco do Vale;Pão francês;1800;0,58;1.044,00",
      ),
      { changes: { "orders/arco/french-roll": 1_800 } },
    ],
    [
      "totals of customers",
      lines(
        "Entrega 11/03/2027",
        "Produto;Quantidade",
        "Arco do Vale;",
        "Pão francês;1700",
        "Total Arco do Vale;1700",
        "Lua de Quintal;",
        "Pão francês;800",
        "Total Lua de Quintal;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700, "orders/lua/french-roll": 800 } },
    ],
    [
      "totals of customers without titles",
      lines(
        "Entrega 11/03/2027",
        "Cliente;Produto;Quantidade",
        "Arco do Vale;;",
        ";Pão francês;1700",
        ";Ciabatta;20",
        "Total Arco do Vale;;1720",
        "Lua de Quintal;;",
        ";Pão francês;800",
        "Total Lua de Quintal;;800",
      ),
      { changes: { "orders/arco/french-roll": 1_700, "orders/arco/ciabatta": 20, "orders/lua/french-roll": 800 } },
    ],
  ])("is read: %s", (_, text, expected) => check(text, WEDNESDAY_BAKE, expected));

  it.each([
    ["Mini francês 25 gramas", "mini frances 25 gramas", "orders/arco/mini-french-roll"],
    ["Pão de hot dog G", "pao de hot dog g", "orders/arco/hot-dog-bun"],
  ])("does not count the size of a bread as its unit: %s", async (name, normalName, target) => {
    const text = lines(
      "Entrega 11/03/2027",
      "Cliente;Produto;Quantidade",
      "Arco do Vale;Ciabatta;30",
      `Arco do Vale;${name};500`,
    );
    const plan = await planFor(text, { answers: { [`name/product/${normalName}`]: "yes" } });
    expect(newValues(plan)).toEqual({ "orders/arco/ciabatta": 30, [target]: 500 });
  });
});
