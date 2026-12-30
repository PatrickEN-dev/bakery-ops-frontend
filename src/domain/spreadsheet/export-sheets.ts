import type { IsoDate } from "../calendar";
import { findById, type Catalog, type Ingredient } from "../catalog";
import { targetKey, type DataKind, type DataTarget } from "../data-change";
import type { DeliveryRecord } from "../history";
import type { PlannedDelivery } from "../planning";
import type { ProductionRun } from "../production-run";
import type { Stock, StockMovement } from "../stock";
import {
  EXPORTED_VALUES_SHEET,
  type ColumnFormat,
  type SheetColumn,
  type SheetContent,
  type SheetValue,
} from "./sheet";

export const EXPORT_SHEETS = [
  "orders",
  "plan",
  "stock",
  "packPrices",
  "salePrices",
  "purchases",
  "recipes",
  "production",
  "sales",
  "movements",
] as const;

export type ExportSheet = (typeof EXPORT_SHEETS)[number];

type ColumnTitle =
  | "bakeDate"
  | "deliveryDate"
  | "date"
  | "customer"
  | "product"
  | "ingredient"
  | "supplier"
  | "pack"
  | "movement"
  | "item"
  | "inStock"
  | "packPrice"
  | "salePrice"
  | "weightGrams"
  | "packs"
  | "yieldUnits"
  | "recipeKilograms"
  | "produced"
  | "unitCost"
  | "dispatched"
  | "sold"
  | "quantity"
  | "unit"
  | "value";

export type ExportTitles = {
  sheets: Record<ExportSheet, string>;
  columns: Record<ColumnTitle, string>;
  movements: Record<StockMovement["kind"], string>;
  units: { kilogram: string; unit: string };
  water: string;
};

export type ExportData = {
  catalog: Catalog;
  run: ProductionRun;
  plannedDeliveries: readonly PlannedDelivery[];
  stock: Stock;
  history: readonly DeliveryRecord[];
  describePack: (ingredient: Ingredient) => string;
  dateOf: (timestamp: string) => IsoDate;
};

const WIDTHS: Record<ColumnFormat, number> = { text: 28, whole: 14, decimal: 14, money: 14, date: 13 };
const GRAMS_PER_KILOGRAM = 1_000;
const CENTS_PER_REAL = 100;

export function exportSheets(data: ExportData, titles: ExportTitles): Record<ExportSheet, SheetContent> {
  const { catalog, run, plannedDeliveries, stock, history, describePack, dateOf } = data;
  const { products, ingredients, customers, suppliers } = catalog;
  const column = (title: ColumnTitle, format: ColumnFormat): SheetColumn => ({
    title: titles.columns[title],
    format,
    width: WIDTHS[format],
  });
  const productColumns = products.map(({ name }): SheetColumn => ({ title: name, format: "whole", width: 18 }));
  const sheet = (name: ExportSheet, columns: SheetColumn[], rows: SheetValue[][]): SheetContent => ({
    name: titles.sheets[name],
    columns,
    rows,
  });
  const nameOf = (items: readonly { id: string; name: string }[], id: string) => findById(items, id).name;

  return {
    orders: sheet(
      "orders",
      [column("bakeDate", "date"), column("customer", "text"), ...productColumns],
      customers.map((customer) => [
        run.productionDate,
        customer.name,
        ...products.map(
          (product) =>
            run.orders.find(({ customerId, productId }) => customerId === customer.id && productId === product.id)
              ?.units ?? 0,
        ),
      ]),
    ),
    plan: sheet(
      "plan",
      [column("deliveryDate", "date"), ...productColumns],
      plannedDeliveries.map(({ deliveryDate, quantities }) => [
        deliveryDate,
        ...products.map(({ id }) => quantities.find(({ productId }) => productId === id)?.units ?? 0),
      ]),
    ),
    stock: sheet(
      "stock",
      [column("ingredient", "text"), column("inStock", "decimal")],
      ingredients.map(({ id, name }) => [
        name,
        (stock.balances.find(({ ingredientId }) => ingredientId === id)?.grams ?? 0) / GRAMS_PER_KILOGRAM,
      ]),
    ),
    packPrices: sheet(
      "packPrices",
      [column("ingredient", "text"), column("supplier", "text"), column("pack", "text"), column("packPrice", "money")],
      ingredients.map((ingredient) => [
        ingredient.name,
        nameOf(suppliers, ingredient.supplierId),
        describePack(ingredient),
        ingredient.packPriceCents / CENTS_PER_REAL,
      ]),
    ),
    salePrices: sheet(
      "salePrices",
      [column("product", "text"), column("weightGrams", "whole"), column("salePrice", "money")],
      products.map(({ name, bakedGrams, salePriceCents }) => [name, bakedGrams, salePriceCents / CENTS_PER_REAL]),
    ),
    purchases: sheet(
      "purchases",
      [
        column("date", "date"),
        column("supplier", "text"),
        column("ingredient", "text"),
        column("packs", "whole"),
        column("packPrice", "money"),
      ],
      stock.openPurchases.flatMap(({ placedAt, supplierId, items }) =>
        items.map(({ ingredientId, packs, packPriceCents }) => [
          dateOf(placedAt),
          nameOf(suppliers, supplierId),
          nameOf(ingredients, ingredientId),
          packs,
          packPriceCents / CENTS_PER_REAL,
        ]),
      ),
    ),
    recipes: sheet(
      "recipes",
      [
        column("product", "text"),
        column("yieldUnits", "whole"),
        column("ingredient", "text"),
        column("recipeKilograms", "decimal"),
      ],
      products.flatMap(({ name, recipe }) => [
        ...recipe.items.map(({ ingredientId, grams }) => [
          name,
          recipe.yieldUnits,
          nameOf(ingredients, ingredientId),
          grams / GRAMS_PER_KILOGRAM,
        ]),
        [name, recipe.yieldUnits, titles.water, recipe.waterGrams / GRAMS_PER_KILOGRAM],
      ]),
    ),
    production: sheet(
      "production",
      [
        column("deliveryDate", "date"),
        column("product", "text"),
        column("produced", "whole"),
        column("unitCost", "money"),
        column("salePrice", "money"),
      ],
      history.map(({ deliveryDate, productId, producedUnits, unitCostCents, salePriceCents }) => [
        deliveryDate,
        nameOf(products, productId),
        producedUnits,
        unitCostCents / CENTS_PER_REAL,
        salePriceCents / CENTS_PER_REAL,
      ]),
    ),
    sales: sheet(
      "sales",
      [
        column("deliveryDate", "date"),
        column("customer", "text"),
        column("product", "text"),
        column("dispatched", "whole"),
        column("sold", "whole"),
      ],
      history.flatMap(({ deliveryDate, productId, sales }) =>
        sales.map(({ customerId, dispatchedUnits, soldUnits }) => [
          deliveryDate,
          nameOf(customers, customerId),
          nameOf(products, productId),
          dispatchedUnits,
          soldUnits,
        ]),
      ),
    ),
    movements: sheet(
      "movements",
      [
        column("date", "date"),
        column("movement", "text"),
        column("item", "text"),
        column("quantity", "decimal"),
        column("unit", "text"),
        column("value", "money"),
      ],
      stock.movements.map((movement) => [
        dateOf(movement.occurredAt),
        titles.movements[movement.kind],
        "ingredientId" in movement ? nameOf(ingredients, movement.ingredientId) : nameOf(products, movement.productId),
        "ingredientId" in movement ? movement.grams / GRAMS_PER_KILOGRAM : movement.units,
        "ingredientId" in movement ? titles.units.kilogram : titles.units.unit,
        movement.valueCents / CENTS_PER_REAL,
      ]),
    ),
  };
}

export function exportedValues(
  { catalog, run, plannedDeliveries, stock }: ExportData,
  kinds: readonly DataKind[],
): SheetContent {
  const values: [DataTarget, number][] = [
    ...run.orders.map(({ customerId, productId, units }): [DataTarget, number] => [
      { kind: "orders", customerId, productId },
      units,
    ]),
    ...plannedDeliveries.flatMap(({ deliveryDate, quantities }) =>
      quantities.map(({ productId, units }): [DataTarget, number] => [
        { kind: "plan", deliveryDate, productId },
        units,
      ]),
    ),
    ...stock.balances.map(({ ingredientId, grams }): [DataTarget, number] => [{ kind: "stock", ingredientId }, grams]),
    ...catalog.ingredients.map(({ id, packPriceCents }): [DataTarget, number] => [
      { kind: "pack-prices", ingredientId: id },
      packPriceCents,
    ]),
    ...catalog.products.map(({ id, salePriceCents }): [DataTarget, number] => [
      { kind: "sale-prices", productId: id },
      salePriceCents,
    ]),
  ];
  const [key, value] = [
    { title: "key", format: "text", width: 40 },
    { title: "value", format: "whole", width: 14 },
  ] as const;
  return {
    name: EXPORTED_VALUES_SHEET,
    isHidden: true,
    columns: [key, value],
    rows: values.filter(([{ kind }]) => kinds.includes(kind)).map(([target, stored]) => [targetKey(target), stored]),
  };
}
