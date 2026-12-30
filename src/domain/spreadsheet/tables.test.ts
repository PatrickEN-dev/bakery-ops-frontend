import { describe, expect, it } from "vitest";
import { textOf } from "./sheet";
import { findTables } from "./tables";
import { sheetFrom, testVocabulary } from "./test-vocabulary";

function tablesIn(text: string) {
  return findTables(sheetFrom(text), testVocabulary).map(({ titles, columns, rows }) => ({
    titles: titles.map(textOf),
    columns: columns.map(({ title }) => title),
    rows: rows.map(({ number }) => number),
  }));
}

describe("findTables", () => {
  it.each([
    [
      "a title and a date above the table",
      "Orders of the day\nDelivery: 11/03\n\nCustomer;French roll;White loaf\nMoon;100;20\nHarbor;50;10",
      [
        {
          titles: ["Orders of the day", "Delivery: 11/03"],
          columns: ["Customer", "French roll", "White loaf"],
          rows: [5, 6],
        },
      ],
    ],
    [
      "two tables, one below the other, the second with its own title",
      "Customer;Product;Quantity\nMoon;French roll;100\n\nPrices\nProduct;Price\nWhite loaf;5",
      [
        { titles: [], columns: ["Customer", "Product", "Quantity"], rows: [2] },
        { titles: ["Prices"], columns: ["Product", "Price"], rows: [6] },
      ],
    ],
    [
      "two order forms, one below the other",
      "Customer: Moon\nDelivery: 11/03\nProduct;Quantity\nFrench roll;100\nCustomer: Harbor\nDelivery: 12/03\nProduct;Quantity\nWhite loaf;5",
      [
        { titles: ["Customer: Moon", "Delivery: 11/03"], columns: ["Product", "Quantity"], rows: [4] },
        { titles: ["Customer: Harbor", "Delivery: 12/03"], columns: ["Product", "Quantity"], rows: [8] },
      ],
    ],
    [
      "order forms with label and value in two cells",
      "Customer;Moon\nDelivery;11/03\nProduct;Quantity\nFrench roll;100",
      [{ titles: ["Customer", "Moon", "Delivery", "11/03"], columns: ["Product", "Quantity"], rows: [4] }],
    ],
    [
      "two tables side by side",
      "Customer;French roll;;Customer;White loaf\nMoon;100;;Valley;5\nHarbor;50;;Moon;8",
      [
        { titles: [], columns: ["Customer", "French roll"], rows: [2, 3] },
        { titles: [], columns: ["Customer", "White loaf"], rows: [2, 3] },
      ],
    ],
    [
      "an empty column inside one table",
      "Customer;French roll;;White loaf\nMoon;100;;5",
      [{ titles: [], columns: ["Customer", "French roll", "White loaf"], rows: [2] }],
    ],
    [
      "a header repeated on every page",
      "Product;Price\nFrench roll;1\nProduct;Price\nWhite loaf;5",
      [
        { titles: [], columns: ["Product", "Price"], rows: [2] },
        { titles: [], columns: ["Product", "Price"], rows: [4] },
      ],
    ],
    [
      "totals below and between the rows",
      "Customer;Product;Quantity\nMoon;French roll;100\nTotal;;100\nHarbor;White loaf;5\nGrand total;;105",
      [{ titles: [], columns: ["Customer", "Product", "Quantity"], rows: [2, 4] }],
    ],
    ["no header", "Moon;French roll;100\nHarbor;White loaf;5", [{ titles: [], columns: ["", "", ""], rows: [1, 2] }]],
    [
      "rows of names without an amount",
      "Product;Customer;Quantity;Unit\nFrench roll;Moon\nWhite loaf;Harbor;-;un\nWhite loaf;Valley;5;un",
      [{ titles: [], columns: ["Product", "Customer", "Quantity", "Unit"], rows: [2, 3, 4] }],
    ],
    [
      "private columns",
      "Customer;CPF;Quantity\nMoon;000;100",
      [{ titles: [], columns: ["Customer", "Quantity"], rows: [2] }],
    ],
    ["nothing but empty rows", ";;\n;;", []],
  ])("understands %s", (_, text, tables) => {
    expect(tablesIn(text)).toEqual(tables);
  });

  it("gives every table its own id", () => {
    const text = "Customer;French roll;;Customer;White loaf\nMoon;100;;Valley;5\n\nCustomer;French roll\nHarbor;50";
    const ids = findTables(sheetFrom(text), testVocabulary).map(({ id }) => id);
    expect(ids).toEqual(["Sheet/1/0", "Sheet/1/3", "Sheet/4/0"]);
  });
});
