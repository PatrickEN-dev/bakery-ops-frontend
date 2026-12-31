import type { Catalog } from "../catalog";
import { createCustomerFinder, createNameMatchers, type Vocabulary } from "./names";
import type { Cell, Sheet } from "./sheet";
import { createColumnReader, type SpreadsheetWords } from "./words";

const COLUMNS: SpreadsheetWords["columns"] = {
  personal: ["cpf"],
  ignored: ["code"],
  total: ["total"],
  specialOrder: ["special order units"],
  history: ["sold"],
  packs: ["packs"],
  weight: ["weight"],
  salePrice: ["sale price"],
  price: ["price"],
  cost: ["cost"],
  balance: ["balance"],
  units: ["quantity"],
  forecast: ["forecast"],
  orderOrUnits: ["order"],
  bakeDate: ["bake date"],
  deliveryDate: ["delivery"],
  anyDate: ["date"],
  unit: ["unit"],
  supplier: ["supplier"],
  customer: ["customer"],
  product: ["product"],
  ingredient: ["ingredient"],
};

export const testWords: SpreadsheetWords = {
  columns: COLUMNS,
  units: {
    kilogram: ["kg"],
    gram: ["g"],
    dozen: ["dozen", "dz"],
    hundred: ["hundred"],
    thousand: ["thousand"],
    pack: ["sack", "box"],
    count: ["un"],
  },
  plainTitleWords: ["in", "new"],
  weekdays: [["sunday"], ["monday"], ["tuesday"], ["wednesday"], ["thursday"], ["friday", "sexta feira"], ["saturday"]],
  months: [["march", "mar"]],
  otherPeriods: ["tomorrow", "next week"],
  dayRoles: { delivery: ["delivery"], week: ["week"], lastDay: ["ending"], writtenOn: ["printed"], today: ["today"] },
  soldTitles: ["sold"],
  specialOrders: ["special orders"],
  orderTitles: ["order", "orders"],
  planTitles: ["plan"],
  otherTitles: ["draft"],
  summaries: ["average"],
  formMarks: ["form"],
  starts: ["since"],
  sources: ["based"],
  validity: ["valid"],
  monthlyTitles: ["count"],
  placePrefixes: ["river"],
  otherPrices: ["draft"],
  totals: ["total", "grand total"],
  fillers: ["the", "of", "sack", "box"],
  shortForms: new Map([["choc", "chocolate"]]),
  sameNames: [["french roll", "salt roll"]],
};

const roll = {
  id: "roll",
  name: "French roll",
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 60,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [] },
};
const flour = {
  id: "flour",
  name: "Wheat flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 9_000,
} as const;

export const testCatalog: Catalog = {
  suppliers: [{ id: "mill", name: "Glass Mill", leadDays: 2 }],
  customers: [
    { id: "moon", name: "Moon Market", shortName: "Moon", segment: "supermarket" },
    { id: "harbor", name: "Harbor Hotel", shortName: "Harbor", segment: "hospitality" },
    { id: "valley", name: "Valley School", shortName: "Valley", segment: "institution" },
  ],
  products: [
    roll,
    { ...roll, id: "loaf", name: "White loaf", bakedGrams: 500 },
    { ...roll, id: "cake", name: "Chocolate cake", bakedGrams: 85 },
  ],
  ingredients: [flour, { ...flour, id: "salt", name: "Salt", packGrams: 10_000 }],
};

export const testVocabulary: Vocabulary = {
  words: testWords,
  meaningOf: createColumnReader(testWords),
  names: createNameMatchers([testCatalog], testWords),
  customersIn: createCustomerFinder([testCatalog], testWords),
};

export function sheetFrom(text: string, name = "Sheet"): Sheet {
  const rows = text.split("\n").map((line, index) => ({
    number: index + 1,
    cells: line.split(";").map((value): Cell | undefined => (value === "" ? undefined : { kind: "text", text: value })),
  }));
  return { name, isHidden: false, hiddenCount: 0, rows };
}
