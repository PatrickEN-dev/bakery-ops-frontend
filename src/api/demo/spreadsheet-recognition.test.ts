import { describe, expect, it } from "vitest";
import { planFor, SATURDAY_BAKE, summaryOf, type ImportOptions } from "./test-bakery";

type Summary = ReturnType<typeof summaryOf>;
type Case = [name: string, text: string, expected: Partial<Summary>, options?: ImportOptions];

const NOTHING: Summary = { tables: [], changes: {}, questions: [], leftOut: [] };

async function check(text: string, expected: Partial<Summary>, options?: ImportOptions) {
  expect(summaryOf(await planFor(text, options))).toEqual({ ...NOTHING, ...expected });
}

describe("orders of the current bake", () => {
  const twoOrders = { "orders/arco/french-roll": 1_850, "orders/lua/french-roll": 920 };

  it.each<Case>([
    [
      "a list with dates",
      "Data;Cliente;Produto;Qtd\n11/03/2027;Supermercado Arco do Vale;Pão francês;1.850\n11/03/2027;Lua de Quintal;Pão francês;920",
      { tables: ["recognized orders"], changes: twoOrders },
    ],
    [
      "the same list in English",
      'Delivery date,Customer,Product,Quantity\n2027-03-11,Arco do Vale,French roll,"1,850"\n2027-03-11,Lua de Quintal,French roll,920',
      { tables: ["recognized orders"], changes: twoOrders },
    ],
    [
      "one column per product, with titles, empty cells and totals",
      "PEDIDOS DO DIA;;;\nEntrega: 11/03/2027;;;\n;;;\nCliente;Pão francês;Ciabatta;TOTAL\nArco do Vale;1.850;;1.850\nFarol de Papel;;70;70\nTOTAL;1.850;70;1.920",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_850, "orders/farol/ciabatta": 70 },
      },
    ],
    [
      "one column per customer, where zero is an order of zero",
      "Delivery: 11/03/2027\nProduct,Arco do Vale,Lua de Quintal,Total\nFrench roll,1850,920,2770\nSweet bun,0,,0",
      { tables: ["recognized orders"], changes: { ...twoOrders, "orders/arco/sweet-bun": 0 } },
    ],
    [
      "abbreviations, a regional name and other units",
      "Entrega;Cli.;Prod.;Qtde;Un;Obs.\n11/03;SUPERM. ARCO DO VALE LTDA;PAO FRANCES 50G;155;dz;cedo\n11/03;SUPERM. ARCO DO VALE LTDA;Pao hot-dog;2;cento;\n11/03;Merc. Lua de Quintal;Cacetinho;920;und;",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_860, "orders/arco/hot-dog-bun": 200, "orders/lua/french-roll": 920 },
      },
    ],
    [
      "a weight in kilograms, when it gives whole units",
      "Entrega;Cliente;Produto;Peso (kg)\n11/03;Arco do Vale;Pão francês;92,5\n11/03;Lua de Quintal;Pão francês;46\n11/03;Farol de Papel;Pão francês;2,51",
      { tables: ["recognized orders"], changes: twoOrders, leftOut: ["not-whole 4"] },
    ],
    [
      "the order form of one customer",
      "Cliente: Arco do Vale\nEntrega: 11/03/2027\nProduto;Quantidade\nPão francês;1500\nPão doce;80",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_500, "orders/arco/sweet-bun": 80 },
      },
    ],
    [
      "two order forms, with label and value in two cells",
      "Cliente;Arco do Vale\nEntrega;11/03/2027\n\nProduto;Quantidade\nPão francês;1850\n\nCliente;Lua de Quintal\nEntrega;11/03/2027\n\nProduto;Quantidade\nPão francês;920",
      { tables: ["recognized orders", "recognized orders"], changes: twoOrders },
    ],
    [
      "the customer and the date in the name of the file",
      "Produto;Quantidade\nPão francês;1850",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 1_850 }, questions: ["which-bake"] },
      { fileName: "Arco_do_Vale.csv", answers: { "which-bake": "yes" } },
    ],
    [
      "standing orders by weekday, of which only the day of the delivery counts",
      "Cliente;Produto;Qua;Qui;Sex\nArco do Vale;Pão francês;1.500;1.850;2.000",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_850 },
        leftOut: ["other-bake 2", "other-bake 2"],
      },
    ],
    [
      "days before and after the bake, and a day that does not exist",
      "Data de entrega;Cliente;Produto;Quantidade\n10/03/2027;Arco do Vale;Pão francês;1.750\n11/03/2027;Arco do Vale;Pão francês;1.850\n12/03/2027;Arco do Vale;Pão francês;2.050\n31/02/2027;Arco do Vale;Pão francês;2.050",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_850 },
        leftOut: ["other-bake 2", "other-bake 4", "unreadable-date 5"],
      },
    ],
    [
      "two deliveries of one bake, added",
      "Entrega;Cliente;Produto;Quantidade\n14/03/2027;Arco do Vale;Pão francês;2.000\n15/03/2027;Arco do Vale;Pão francês;1.550",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 3_550 } },
      { bake: SATURDAY_BAKE },
    ],
    [
      "only one of the two deliveries of a bake",
      "Entrega;Cliente;Produto;Quantidade\n14/03/2027;Arco do Vale;Pão francês;2.000",
      { tables: ["recognized orders"], leftOut: ["partial-run 2"] },
      { bake: SATURDAY_BAKE },
    ],
    [
      "an order number, a repeated line and two orders of one customer",
      "Pedido;Entrega;Cliente;Produto;Quantidade\n1;11/03;Arco do Vale;Pão francês;1200\n2;11/03;Arco do Vale;Pão francês;600\n3;11/03;Lua de Quintal;Pão francês;920\n3;11/03;Lua de Quintal;Pão francês;920",
      {
        tables: ["recognized orders"],
        changes: { "orders/lua/french-roll": 920 },
        leftOut: ["conflict 2", "conflict 3", "repeated 5"],
      },
    ],
    [
      "a name written only in the first row of a group",
      "Entrega;Cliente;Produto;Quantidade\n11/03;Arco do Vale;Pão francês;1850\n11/03;;Pão doce;80",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_850 },
        leftOut: ["missing-name 3"],
      },
    ],
    [
      "invisible characters and spaces between thousands",
      "\u200bCliente;Entrega;Produto ;Quantidade\nArco do Vale;11/03;Pa\u0303o france\u0302s;1\u00a0850\n\u202eLua de Quintal\u202c;11/03;Pão\u200b francês;920",
      { tables: ["recognized orders"], changes: twoOrders },
    ],
    [
      "numbers and names that are not what they look like",
      "Entrega;Cliente;Produto;Quantidade;__proto__\n11/03;Arco do Vale;Pão francês;=900+900;1\n11/03;Lua de Quintal;Pão francês;1e5;1\n11/03;Campo Sereno;Pão francês;400;1\n11/03;Usina Andaluz;Pão francês;320;1\n11/03;Farol de Papel;Pão francês;100000;1\n11/03;__proto__;Pão francês;5;1",
      {
        tables: ["recognized orders"],
        changes: { "orders/campo/french-roll": 400, "orders/usina/french-roll": 320 },
        leftOut: ["not-a-number 2", "not-a-number 3", "unknown-name 7", "out-of-range 6"],
      },
    ],
  ])("reads %s", (_, text, expected, options) => check(text, expected, options));
});

describe("the week plan", () => {
  it.each<Case>([
    [
      "one column per day",
      "Programação da semana;;\nProduto;Sex 12/03;Sáb 13/03\nPão francês;3.900;4.300\nCiabatta;260;310",
      {
        tables: ["recognized plan"],
        changes: {
          "plan/2027-03-12/french-roll": 3_900,
          "plan/2027-03-13/french-roll": 4_300,
          "plan/2027-03-12/ciabatta": 260,
          "plan/2027-03-13/ciabatta": 310,
        },
      },
    ],
    [
      "one row per weekday",
      "Dia;Pão francês;Pão doce\nsexta;3.900;630\nsegunda-feira;3.100;550",
      {
        tables: ["recognized plan"],
        changes: {
          "plan/2027-03-12/french-roll": 3_900,
          "plan/2027-03-12/sweet-bun": 630,
          "plan/2027-03-15/french-roll": 3_100,
          "plan/2027-03-15/sweet-bun": 550,
        },
      },
    ],
    [
      "a list with days outside the week",
      "Date,Product,Planned units\n2027-03-11,French roll,3600\n2027-03-12,French roll,3900\n2027-03-25,French roll,4000",
      {
        tables: ["recognized plan"],
        changes: { "plan/2027-03-12/french-roll": 3_900 },
        leftOut: ["other-week 2", "other-week 4"],
      },
    ],
  ])("reads %s", (_, text, expected, options) => check(text, expected, options));
});

describe("the stock count", () => {
  it.each<Case>([
    [
      "several units in one column, and no guess for litres",
      "Contagem de estoque - 10/03/2027;;;;\nProduto;Un;Qtd mínima;Qtd máxima;Saldo atual\nFarinha de trigo;kg;400;2000;1.262,50\nFermento fresco;cx 10kg;2;8;3,5\nMargarina;bd 15kg;1;6;4\nSal;g;5000;50000;32.500\nÓleo de soja;L;10;60;22",
      {
        tables: ["recognized stock"],
        changes: {
          "stock/wheat-flour": 1_262_500,
          "stock/fresh-yeast": 35_000,
          "stock/margarine": 60_000,
          "stock/salt": 32_500,
        },
        leftOut: ["unknown-unit 7"],
      },
    ],
    [
      "the unit in the title, and yesterday's date in a column",
      "Date,Ingredient,On hand (kg),Par level (kg)\n2027-03-09,Wheat flour,1262.5,400\n2027-03-09,Semi-cured cheese,12.75,5",
      { tables: ["recognized stock"], changes: { "stock/wheat-flour": 1_262_500, "stock/cheese": 12_750 } },
    ],
    [
      "a zero, which empties the stock, and an empty cell, which changes nothing",
      "Insumo;Em estoque (kg)\nFarinha de trigo;1262,5\nSal;0\nAçúcar;",
      { tables: ["recognized stock"], changes: { "stock/wheat-flour": 1_262_500, "stock/salt": 0 } },
    ],
  ])("reads %s", (_, text, expected, options) => check(text, expected, options));
});

describe("prices", () => {
  it.each<Case>([
    [
      "the price list of a supplier",
      "CÓD.;DESCRIÇÃO;UNID;PREÇO\n56;ACUCAR CRISTAL SC 25KG;SC;R$ 82,00\n57;SAL SC 25KG;SC;R$ 41,00\n58;MELHORADOR DE MASSA PCT 5KG;PCT;R$ 76,90\n59;MARGARINA CX 24X500G;CX;R$ 190,00\n60;DETERGENTE NEUTRO GL 5L;GL;R$ 19,90",
      {
        tables: ["recognized pack-prices"],
        changes: { "pack-prices/sugar": 8_200, "pack-prices/salt": 4_100, "pack-prices/improver": 7_690 },
        leftOut: ["other-pack 5", "unknown-name 6"],
      },
    ],
    [
      "prices per kilogram, turned into prices per pack",
      "Ingrediente;R$/kg\nFarinha de trigo;3,62\nQueijo meia cura;39,50",
      {
        tables: ["recognized pack-prices"],
        changes: { "pack-prices/wheat-flour": 9_050, "pack-prices/cheese": 19_750 },
      },
    ],
    [
      "sale prices next to cost and margin",
      "Produto;Custo unitário;Margem;Preço de venda\nPão francês;0,16;72%;0,60\nPão de forma;1,68;72%;6,10",
      { tables: ["recognized sale-prices"], changes: { "sale-prices/french-roll": 60, "sale-prices/white-loaf": 610 } },
    ],
    [
      "sale prices per kilogram, unit and dozen",
      "Product,Unit,Price (BRL)\nFrench roll,kg,12.00\nMini French roll,ea,0.35\nSweet bun,dozen,9.60",
      {
        tables: ["recognized sale-prices"],
        changes: { "sale-prices/french-roll": 60, "sale-prices/mini-french-roll": 35, "sale-prices/sweet-bun": 80 },
      },
    ],
    [
      "a price of zero and one in dollars, which stay out",
      "Insumo;Preço saco\nSal;0\nPré-mistura de brioche;US$ 32,00\nPolvilho azedo;178,00",
      {
        tables: ["recognized pack-prices"],
        changes: { "pack-prices/cassava-starch": 17_800 },
        leftOut: ["not-a-number 3", "out-of-range 2"],
      },
    ],
  ])("reads %s", (_, text, expected, options) => check(text, expected, options));
});

describe("a list of prices with names that are not known", () => {
  const prices = (unknownNames: readonly string[]) =>
    ["Produto;Preço de venda", "Pão francês;0,60", "Pão doce;0,80", ...unknownNames.map((name) => `${name};1,00`)].join(
      "\n",
    );

  it("is read when the site knows at least half of the names", () =>
    check(prices(["Sonho", "Baguete"]), {
      tables: ["recognized sale-prices"],
      changes: { "sale-prices/french-roll": 60, "sale-prices/sweet-bun": 80 },
      leftOut: ["unknown-name 4", "unknown-name 5"],
    }));

  it("is a question when the site knows less than half of them", () =>
    check(prices(["Sonho", "Baguete", "Croissant"]), {
      tables: ["unsure"],
      questions: ["few-matches: sale-prices Preço de venda"],
    }));
});

describe("files that become a question", () => {
  it.each<Case>([
    [
      "orders without any date",
      "Cliente;Produto;Quantidade\nArco do Vale;Pão francês;1850",
      { tables: ["recognized orders"], questions: ["which-bake"] },
    ],
    [
      "orders dated with the day of the bake",
      "Data;Cliente;Produto;Quantidade\n10/03/2027;Arco do Vale;Pão francês;1500\n10/03/2027;Lua de Quintal;Pão francês;950",
      { tables: ["recognized orders"], questions: ["which-bake"] },
    ],
    [
      "last month's orders that could be read as this bake's with the month first",
      "Data de entrega;Cliente;Produto;Quantidade\n05/04/2027;Arco do Vale;Pão francês;1500\n05/04/2027;Lua de Quintal;Pão francês;900",
      { tables: ["recognized orders"], questions: ["date-order"] },
      { bake: "2027-05-03" },
    ],
    [
      "a weight without its unit",
      "Entrega;Cliente;Produto;Peso\n11/03;Arco do Vale;Pão francês;85\n11/03;Lua de Quintal;Pão francês;40",
      { tables: ["unsure"], questions: ["unclear-columns: orders kilogram Peso"] },
    ],
    [
      "thousands that another program turned into units",
      "Entrega;Cliente;Produto;Quantidade\n11/03;Arco do Vale;Pão francês;1.7\n11/03;Lua de Quintal;Pão francês;2\n11/03;Campo Sereno;Pão francês;410",
      {
        tables: ["recognized orders"],
        changes: { "orders/campo/french-roll": 410 },
        questions: ["unusual-values"],
        leftOut: ["not-whole 2"],
      },
    ],
    [
      "a stock count with last month's date in the title",
      "Contagem de 05/02/2027\nIngrediente;Saldo kg\nFarinha de trigo;1262,5\nSal;12",
      { tables: ["recognized stock"], questions: ["stated-day"] },
    ],
    [
      "a stock count with last month's date in a column",
      "Data;Ingrediente;Saldo kg\n05/02/2027;Farinha de trigo;1262,5\n05/02/2027;Sal;12",
      { tables: ["recognized stock"], questions: ["stated-day"] },
    ],
    [
      "a stock count with last month's date in the name of the file",
      "Ingrediente;Saldo kg\nFarinha de trigo;1262,5\nSal;12",
      { tables: ["recognized stock"], questions: ["stated-day"] },
      { fileName: "estoque_05-02-2027.csv" },
    ],
    [
      "an ideal stock",
      "Ingrediente;Estoque ideal kg\nFarinha de trigo;900\nSal;50",
      { tables: ["unsure"], questions: ["other-subject: stock Estoque ideal kg"] },
    ],
    [
      "the price of a competitor",
      "Produto;Preço concorrente\nPão francês;0,75\nPão doce;0,99",
      { tables: ["unsure"], questions: ["unclear-columns: sale-prices Preço concorrente"] },
    ],
    [
      "an old and a new price",
      "Produto;Preço antigo;Preço novo\nPão francês;0,58;0,62\nPão doce;0,78;0,85",
      { tables: ["unsure"], questions: ["unclear-columns: sale-prices Preço antigo | sale-prices Preço novo"] },
    ],
    [
      "a list of prices per kilogram that does not say so",
      "Ingrediente;Preço\nFarinha de trigo;3,60\nQueijo meia cura;39,00\nSal;1,70",
      { tables: ["recognized pack-prices"], questions: ["unusual-values"] },
    ],
    [
      "ingredients with a quantity that can be anything",
      "Ingrediente;Quantidade\nFarinha de trigo;40\nSal;2",
      { tables: ["unsure"], questions: ["unclear-columns: stock kilogram Quantidade | stock pack Quantidade"] },
    ],
    [
      "a sheet of monthly movements",
      "Controle de estoque\nProduto;Qtd Inicial 01/03;Compra 05/03;Saída 10/03;Total\nFarinha de trigo 25kg;9;25;4;30\nMargarina bd 15kg;1;4;2;3",
      { tables: ["unsure"], questions: ["unclear-columns: stock kilogram Total | stock pack Total"] },
    ],
    [
      "orders without a header",
      "Arco do Vale;Pão francês;1800\nLua de Quintal;Pão francês;900",
      { tables: ["unsure"], questions: ["unclear-columns: orders"] },
    ],
    [
      "a column called order, a number or a quantity",
      "Entrega;Pedido;Cliente;Produto\n11/03;1001;Arco do Vale;Pão francês\n11/03;1002;Lua de Quintal;Pão francês",
      { tables: ["unsure"], questions: ["unclear-columns: orders Pedido"] },
    ],
    [
      "breads that only look alike",
      "Entrega;Cliente;Produto;Quantidade\n11/03;Arco do Vale;Pão francês integral;200\n11/03;Arco do Vale;Pão francês;1850\n11/03;Lua de Quintal;Pão doce com creme;80",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_850 },
        questions: ["same-name", "same-name"],
      },
    ],
    [
      "two stores of one customer",
      "Entrega;Cliente;Produto;Quantidade\n11/03;Arco do Vale - Loja 1;Pão francês;1000\n11/03;Arco do Vale - Loja 2;Pão francês;500",
      { tables: ["recognized orders"], questions: ["same-name", "same-name"] },
    ],
    [
      "the stock of a grocery",
      "Produto;Unidade;Estoque\nArroz 5kg;fd;30\nFeijão 1kg;fd;22\nSal 25kg;sc;12\nAçúcar cristal 25kg;sc;8\nSabão em pó 1kg;cx;9\nMacarrão 500g;cx;18",
      { tables: ["unsure"], questions: ["few-matches: stock Estoque"] },
    ],
    [
      "the stock of a pharmacy",
      "Produto;Estoque;Preço\nDipirona;120;8,90\nSal de frutas;40;3,50\nSoro;60;5,00\nAçúcar;5;6,00",
      { tables: ["unsure"], questions: ["unclear-columns: stock kilogram Estoque | stock pack Estoque"] },
    ],
    [
      "the menu of a café",
      "Item;Preço\nPão francês;1,80\nPão de queijo;5,50\nPão doce;3,50\nCafé;5,00",
      { tables: ["recognized sale-prices"], questions: ["unusual-values"], leftOut: ["unknown-name 5"] },
    ],
    [
      "a menu with only one bread of the bakery",
      "Item;Preço\nFeijoada;45,00\nPão de queijo;1,20\nMoqueca;60,00",
      { tables: ["unsure"], questions: ["few-matches: sale-prices Preço"] },
    ],
    [
      "the number of people per bread",
      "Data;Pão francês;Ciabatta;Pão doce\n12/03/2027;2;1;1\n13/03/2027;3;1;1",
      { tables: ["recognized plan"], questions: ["unusual-values"] },
    ],
  ])("asks about %s", (_, text, expected, options) => check(text, expected, options));
});

describe("files that the site does not import", () => {
  it.each<Case>([
    [
      "the dated orders of another bakery",
      "Cliente;Produto;Quantidade;Entrega\nPadaria do Sol;Pão francês;300;12/03/2027\nMercado Azul;Pão doce;50;12/03/2027",
      { tables: ["incomplete known-customer"] },
    ],
    [
      "the orders of another bakery, one column per bread",
      "Entrega;Cliente;Pão francês;Pão doce\n12/03;Padaria do Sol;300;50",
      { tables: ["incomplete known-customer"] },
    ],
    [
      "the orders of another bakery, without dates and with other breads",
      "Cliente;Produto;Quantidade\nLanchonete da Praça;Croissant;40\nCantina do Porto;Baguete;60",
      { tables: ["unrelated"] },
    ],
    [
      "an order form without its customer",
      "Produto;Quantidade\nPão francês;1850\nPão doce;200",
      { tables: ["incomplete customer-or-date"] },
    ],
    [
      "units sold",
      "Cliente;Produto;Unidades vendidas\nArco do Vale;Pão francês;44000",
      { tables: ["export-only history"] },
    ],
    ["returns", "Cliente;Produto;Qtd devolvida\nArco do Vale;Pão francês;30", { tables: ["export-only history"] }],
    [
      "invoices",
      "Cliente;Produto;Quantidade faturada\nArco do Vale;Pão francês;30000",
      { tables: ["export-only history"] },
    ],
    [
      "a production control sheet",
      "CÓDIGO;PRODUTO;PEDIDO;PRODUÇÃO REALIZADA;PERDAS;SOBRAS\n1;Pão francês;3.400;3.480;45;35",
      { tables: ["export-only history"] },
    ],
    [
      "purchases",
      "Data da compra;Fornecedor;Descrição;Qtd nota;Valor uni\n10/03/2027;Moinho Espiga de Vidro;Farinha de trigo sc 25kg;40;87,50",
      { tables: ["export-only purchases"] },
    ],
    [
      "recipes",
      "Recipe,Yield (units),Ingredient,Grams\nCiabatta,180,Wheat flour,10000\nCiabatta,180,Salt,200",
      { tables: ["export-only recipes"] },
    ],
    [
      "a payroll",
      "Matrícula;Funcionário;CPF;Cargo;Salário\n1;Pessoa A;000.000.000-00;Padeiro;2.300,00",
      { tables: ["unrelated"] },
    ],
    [
      "a bank statement with payments of customers",
      "Data;Histórico;Valor\n10/03/2027;PIX Supermercado Arco do Vale;1200,00\n11/03/2027;Mercado Lua de Quintal;830,00",
      { tables: ["unrelated"] },
    ],
    ["a football table", "Time;Pontos;Jogos;Gols\nTime Azul;55;28;44\nTime Verde;47;28;36", { tables: ["unrelated"] }],
    ["school grades", "Aluno;Português;Matemática;Média\nAna;7,5;8;7,75\nBruno;6;5,5;5,75", { tables: ["unrelated"] }],
    [
      "the stock of a hardware store",
      "Código;Produto;Unidade;Estoque atual;Preço\n102;Massa corrida 25kg;sc;30;54,90\n103;Cimento 50kg;sc;60;38,50",
      { tables: ["unrelated"] },
    ],
    [
      "a list of customers with private data",
      "Razão social;CNPJ;Telefone;E-mail\nSupermercado Arco do Vale Ltda;00.000.000/0000-00;(00) 0000-0000;a@example.com",
      { tables: ["unrelated"] },
    ],
    ["only a header", "Cliente;Produto;Quantidade", { tables: ["unrelated"] }],
  ])("refuses %s", (_, text, expected, options) => check(text, expected, options));
});

describe("details that must not become a wrong number", () => {
  it.each<Case>([
    [
      "a bread written in the notes does not replace the bread that was ordered",
      "Entrega;Cliente;Produto;Quantidade;Obs\n11/03;Arco do Vale;Pão doce;210;Pão francês\n11/03;Lua de Quintal;Broa;50;\n11/03;Lua de Quintal;Pão francês;920;",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/sweet-bun": 210, "orders/lua/french-roll": 920 },
        leftOut: ["unknown-name 3"],
      },
    ],
    [
      "a column titled as the product wins over one without a title that is full of breads",
      "Entrega;Cliente;Produto;Quantidade;Trocar por\n11/03;Arco do Vale;Broa;210;Pão francês\n11/03;Lua de Quintal;Pão francês;920;Pão doce",
      {
        tables: ["recognized orders"],
        changes: { "orders/lua/french-roll": 920 },
        leftOut: ["unknown-name 2"],
      },
    ],
    [
      "the word total in the notes does not make a row disappear",
      "Entrega;Cliente;Produto;Quantidade;Obs\n11/03;Arco do Vale;Pão francês;1850;Total\n11/03;Lua de Quintal;Pão francês;920;",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 1_850, "orders/lua/french-roll": 920 } },
    ],
    [
      "a delivery that was refused does not make the other one the whole order",
      "Entrega;Cliente;Produto;Quantidade\n14/03/2027;Arco do Vale;Pão francês;2000\n14/03/2027;Arco do Vale;Pão francês;2100\n15/03/2027;Arco do Vale;Pão francês;1550\n14/03/2027;Lua de Quintal;Pão francês;dois mil\n15/03/2027;Lua de Quintal;Pão francês;900\n14/03/2027;Farol de Papel;Ciabatta;70\n15/03/2027;Farol de Papel;Ciabatta;0",
      {
        tables: ["recognized orders"],
        changes: { "orders/farol/ciabatta": 70 },
        leftOut: ["not-a-number 5", "conflict 2", "conflict 3", "partial-run 4", "partial-run 6"],
      },
      { bake: SATURDAY_BAKE },
    ],
    [
      "an unknown customer above the table is not the week plan",
      "Cliente: Padaria do Sol\nProduto;Quantidade;Entrega\nPão francês;300;12/03/2027\nPão doce;50;12/03/2027",
      { tables: ["incomplete known-customer"] },
    ],
    [
      "an unknown customer above one column per day is not the week plan",
      "Cliente;Padaria do Sol\nProduto;12/03/2027;14/03/2027\nPão francês;300;320\nPão doce;50;60",
      { tables: ["incomplete known-customer"] },
    ],
    [
      "a column of unknown texts beside the breads is asked about",
      "Entrega;Destino;Produto;Quantidade\n12/03/2027;Padaria do Sol;Pão francês;300\n12/03/2027;Mercado Azul;Pão doce;50",
      { tables: ["unsure"], questions: ["unclear-columns: plan Quantidade"] },
    ],
    [
      "the delivery date is used when there is also the date of the order",
      "Data;Entrega;Cliente;Produto;Quantidade\n08/03/2027;11/03/2027;Arco do Vale;Pão francês;1850",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 1_850 } },
    ],
    [
      "money in a column of units is refused",
      "Entrega;Cliente;Produto;Quantidade\n11/03;Arco do Vale;Pão francês;R$ 1850\n11/03;Lua de Quintal;Pão francês;920",
      {
        tables: ["recognized orders"],
        changes: { "orders/lua/french-roll": 920 },
        leftOut: ["unknown-unit 2"],
      },
    ],
    [
      "dots in the dates say nothing about the dots in the numbers",
      "Data;Ingrediente;Saldo kg\n10.03.2027;Sal;1.500\n10.03.2027;Farinha de trigo;1262",
      {
        tables: ["recognized stock"],
        changes: { "stock/wheat-flour": 1_262_000 },
        questions: ["decimal-mark"],
      },
    ],
    [
      "zero is a value like any other and is never questioned",
      "Fornada;Cliente;Pão francês;Pão doce\n10/03/2027;Arco do Vale;0;0\n10/03/2027;Lua de Quintal;0;0",
      {
        tables: ["recognized orders"],
        changes: {
          "orders/arco/french-roll": 0,
          "orders/arco/sweet-bun": 0,
          "orders/lua/french-roll": 0,
          "orders/lua/sweet-bun": 0,
        },
      },
    ],
    [
      "a pack of ten thousand grams weighs ten kilograms",
      "Ingrediente;Un;Saldo\nFermento fresco 10.000 g;cx;4\nSal;kg;50",
      { tables: ["recognized stock"], changes: { "stock/fresh-yeast": 40_000, "stock/salt": 50_000 } },
    ],
    [
      "a negative number is out of range",
      "Ingrediente;Saldo kg\nFarinha de trigo;1262\nSal;-50",
      { tables: ["recognized stock"], changes: { "stock/wheat-flour": 1_262_000 }, leftOut: ["out-of-range 3"] },
    ],
  ])("%s", (_, text, expected, options) => check(text, expected, options));

  it("counts dozens when the title of the bread says so", async () => {
    const text = "Entrega: 11/03/2027\nCliente;Pão francês (dz);Pão doce\nArco do Vale;150;200";
    const plan = await planFor(text, { answers: { "name/product/pao frances dz": "yes" } });
    expect(summaryOf(plan).changes).toEqual({ "orders/arco/french-roll": 1_800, "orders/arco/sweet-bun": 200 });
  });

  it("counts hundreds when the name of the bread says so", async () => {
    const text =
      "Entrega: 11/03/2027\nCliente;Produto;Quantidade\nArco do Vale;Pão de hot dog (cento);2\nArco do Vale;Pão francês;1700";
    const plan = await planFor(text, { answers: { "name/product/pao de hot dog cento": "yes" } });
    expect(summaryOf(plan).changes).toEqual({ "orders/arco/hot-dog-bun": 200, "orders/arco/french-roll": 1_700 });
  });

  it("does not confuse two powders of the pantry", async () => {
    const plan = await planFor("Ingrediente;Saldo kg\nFermento em pó;5\nLeite em pó;20");
    expect(summaryOf(plan)).toEqual(expect.objectContaining({ questions: [], leftOut: ["unknown-name 2"] }));
  });
});

describe("tables where one small detail decides", () => {
  it.each<Case>([
    [
      "a date with points beside a customer that is not on the site",
      "Cliente: Arco do Vale\nProduto;Entrega;Quantidade\nPão francês;11.03.2027;1700\nPadaria do João;11.03.2027;\nCiabatta;11.03.2027;80",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 1_700 }, questions: ["one-customer"] },
    ],
    [
      "a list of customers below the name of one of them",
      "Cliente: Arco do Vale\nEntrega: 11/03/2027\nCliente;Pão francês\nArco do Vale;1700\nLua de Quintal;800",
      { tables: ["unsure"], questions: ["other-subject: orders Pão francês"] },
    ],
    [
      "a list of its own customer",
      "Cliente: Arco do Vale\nEntrega: 11/03/2027\nCliente;Pão francês\nArco do Vale;1700",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 1_700 } },
    ],
    [
      "a stranger in a list below the name of one of its customers",
      "Pedidos Arco do Vale\nEntrega: 11/03/2027\nCliente;Pão francês\nArco do Vale;1700\nPadaria Nova;800",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_700 },
        leftOut: ["unknown-name 5"],
      },
    ],
    [
      "the week form of a customer that is not on the site",
      "Pedido semanal - Padaria Nova\nProduto;sex;sáb\nPão francês;410;390",
      { tables: ["unsure"], questions: ["other-subject: plan"] },
    ],
    [
      "a forecast of the orders",
      "Previsão de pedidos da semana\nProduto;sex;sáb\nPão francês;4100;5200",
      {
        tables: ["recognized plan"],
        changes: { "plan/2027-03-12/french-roll": 4_100, "plan/2027-03-13/french-roll": 5_200 },
      },
    ],
    [
      "dates below two titles",
      "Plano\nProduto;Entrega;Entrega\n;11/03/2027;12/03/2027\nPão francês;1700;800",
      { tables: ["incomplete amount"] },
    ],
    [
      "a bread beside a unit above the titles",
      "Cliente: Arco do Vale\nEntrega: 11/03/2027\nPão francês;unidade\nProduto;Quantidade\nCiabatta;80",
      { tables: ["recognized orders"], changes: { "orders/arco/ciabatta": 80 } },
    ],
    [
      "a title with a bread that is almost known",
      "Entrega 11/03/2027\n;Pão francês;Ciabatta especial\nArco do Vale;1700;20",
      { tables: ["recognized orders"], changes: { "orders/arco/french-roll": 1_700 }, questions: ["same-name"] },
    ],
    [
      "one title twice",
      "Entrega 11/03/2027\nProduto;Quantidade;Produto;Preço\nPão francês;1700;Ciabatta;5",
      { tables: ["unsure"], questions: ["unclear-columns: sale-prices Preço"] },
    ],
    [
      "two columns without a meaning",
      "Entrega 11/03/2027\nCliente;Produto;A;B\nArco do Vale;Pão francês;1700;5\nLua de Quintal;Pão francês;800;6",
      { tables: ["incomplete amount"] },
    ],
    [
      "two columns of a count without a unit",
      "Ingrediente;A;B\nSal;50;20\nAçúcar;30;10",
      { tables: ["incomplete amount"] },
    ],
    [
      "a size in the title of a count",
      "Ingrediente;Saldo 25kg\nSal;50\nAçúcar;30",
      { tables: ["recognized stock"], changes: { "stock/sugar": 750_000 }, questions: ["unusual-value"] },
    ],
    [
      "a similar customer beside its label",
      "Cliente;Arco do Vale (matriz)\nEntrega 11/03/2027\nProduto;Quantidade\nPão francês;1700",
      { tables: ["recognized orders"], questions: ["same-name"] },
    ],
    [
      "a customer with a number between the breads of another",
      "Entrega 11/03/2027\nCliente: Arco do Vale\nProduto;Quantidade\nPão francês;1700\nFarol de Papel;300\nPadaria Nova;\nCiabatta;80\nOutro nome;\nPão doce;20",
      {
        tables: ["recognized orders"],
        changes: { "orders/arco/french-roll": 1_700 },
        questions: ["one-customer"],
        leftOut: ["unknown-name 5"],
      },
    ],
    [
      "a number without a title beside orders without a day",
      "Cliente;Pão francês;\nArco do Vale;1700;5",
      { tables: ["recognized orders"], questions: ["which-bake", "untitled-columns"] },
    ],
  ])("%s", (_, text, expected) => check(text, expected));
});
