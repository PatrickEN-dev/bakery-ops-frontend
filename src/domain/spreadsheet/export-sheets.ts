import type { IsoDate } from "../calendar";
import { findById, isBread, isRegular, type Catalog, type Ingredient, type Product } from "../catalog";
import { targetKey, type DataKind, type DataTarget } from "../data-change";
import { PAST_SPECIAL_ORDERS, type ReportedDelivery } from "../history";
import type { CartStep, LossDestination, PastLoss, Room, StopArea, StopCause } from "../night-floor";
import { racksOfNight, type PastNight } from "../past-night";
import type { PlannedDelivery } from "../planning";
import { catalogOfNight, type ProductionRun } from "../production-run";
import { salesValueCents, type SpecialOrder } from "../special-order";
import type { Stock, StockLossReason, StockMovement } from "../stock";
import type { StoreroomLoss } from "../storeroom-losses";
import { CENTS_PER_REAL, GRAMS_PER_KILOGRAM } from "../units";
import { EXPORTED_VALUES_SHEET, type ColumnFormat, type SheetColumn, type SheetContent } from "./sheet";

export const EDITABLE_SHEETS = [
  "orders",
  "plan",
  "stock",
  "pack-prices",
  "sale-prices",
] as const satisfies readonly DataKind[];

export const EXPORT_SHEETS = [
  ...EDITABLE_SHEETS,
  "special-orders",
  "purchases",
  "recipes",
  "production",
  "sales",
  "losses",
  "storeroom-losses",
  "movements",
  "doughs",
  "racks",
  "rooms",
  "stops",
  "ingredient-lots",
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
  | "expectedOn"
  | "yieldUnits"
  | "recipeKilograms"
  | "produced"
  | "unitCost"
  | "dispatched"
  | "sold"
  | "soldValue"
  | "specialOrderUnits"
  | "lossCause"
  | "lost"
  | "quantity"
  | "unit"
  | "value"
  | "lot"
  | "mixerTime"
  | "mixerCelsius"
  | "ovenTime"
  | "ovenCelsius"
  | "packingTime"
  | "packingCelsius"
  | "destination"
  | "dough"
  | "time"
  | "celsius"
  | "pieceGrams"
  | "writtenBy"
  | "room"
  | "place"
  | "ovenNumber"
  | "stoppedAt"
  | "stopCause"
  | "stoppedMinutes"
  | "expiresOn"
  | "leftInLot";

export type ExportTitles = {
  sheets: Record<ExportSheet, string>;
  columns: Record<ColumnTitle, string>;
  movements: Record<StockMovement["kind"], string>;
  lossCauses: Record<PastLoss["cause"], string>;
  lossDestinations: Record<LossDestination, string>;
  lossReasons: Record<StockLossReason, string>;
  stopAreas: Record<StopArea, string>;
  stopCauses: Record<StopCause, string>;
  rooms: Record<Room, string>;
  pastSpecialOrders: string;
  units: { kilogram: string; unit: string };
  water: string;
};

export type ExportData = {
  catalog: Catalog;
  run: ProductionRun;
  plannedDeliveries: readonly PlannedDelivery[];
  specialOrders: readonly SpecialOrder[];
  stock: Stock;
  history: readonly ReportedDelivery[];
  pastLosses: readonly PastLoss[];
  storeroomLosses: readonly StoreroomLoss[];
  pastNights: readonly PastNight[];
  describePack: (ingredient: Ingredient) => string;
  dateOf: (timestamp: string) => IsoDate;
  timeOf: (timestamp: string) => string;
};

type ExportTable = Pick<SheetContent, "columns" | "rows">;

const WIDTHS: Record<ColumnFormat, number> = { text: 28, whole: 14, decimal: 14, money: 14, date: 13 };
const PRODUCT_WIDTH = 18;

const TABLES: Record<ExportSheet, (data: ExportData, titles: ExportTitles) => ExportTable> = {
  orders: ordersTable,
  plan: planTable,
  stock: stockTable,
  "pack-prices": packPricesTable,
  "sale-prices": salePricesTable,
  "special-orders": specialOrdersTable,
  purchases: purchasesTable,
  recipes: recipesTable,
  production: productionTable,
  sales: salesTable,
  losses: lossesTable,
  "storeroom-losses": storeroomLossesTable,
  movements: movementsTable,
  doughs: doughsTable,
  racks: racksTable,
  rooms: roomsTable,
  stops: stopsTable,
  "ingredient-lots": ingredientLotsTable,
};

export function exportSheet(sheet: ExportSheet, data: ExportData, titles: ExportTitles): SheetContent {
  return { name: titles.sheets[sheet], ...TABLES[sheet](data, titles) };
}

function ordersTable({ catalog, run }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [column(columns.bakeDate, "date"), column(columns.customer, "text"), ...productColumns(catalog.products)],
    rows: catalog.customers
      .filter(isRegular)
      .map((customer) => [
        run.productionDate,
        customer.name,
        ...catalog.products.map(
          (product) =>
            run.orders.find(({ customerId, productId }) => customerId === customer.id && productId === product.id)
              ?.units ?? 0,
        ),
      ]),
  };
}

function planTable({ catalog, plannedDeliveries }: ExportData, { columns }: ExportTitles): ExportTable {
  const breads = catalog.products.filter(isBread);
  return {
    columns: [column(columns.deliveryDate, "date"), ...productColumns(breads)],
    rows: plannedDeliveries.map(({ deliveryDate, quantities }) => [
      deliveryDate,
      ...breads.map(({ id }) => quantities.find(({ productId }) => productId === id)?.units ?? 0),
    ]),
  };
}

function stockTable({ catalog, stock }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [column(columns.ingredient, "text"), column(columns.inStock, "decimal")],
    rows: catalog.ingredients.map(({ id, name }) => [
      name,
      (stock.balances.find(({ ingredientId }) => ingredientId === id)?.grams ?? 0) / GRAMS_PER_KILOGRAM,
    ]),
  };
}

function packPricesTable({ catalog, describePack }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.ingredient, "text"),
      column(columns.supplier, "text"),
      column(columns.pack, "text"),
      column(columns.packPrice, "money"),
    ],
    rows: catalog.ingredients.map((ingredient) => [
      ingredient.name,
      nameIn(catalog.suppliers, ingredient.supplierId),
      describePack(ingredient),
      ingredient.packPriceCents / CENTS_PER_REAL,
    ]),
  };
}

function salePricesTable({ catalog }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.product, "text"),
      column(columns.weightGrams, "whole"),
      column(columns.salePrice, "money"),
    ],
    rows: catalog.products.map(({ name, bakedGrams, salePriceCents }) => [
      name,
      bakedGrams,
      salePriceCents / CENTS_PER_REAL,
    ]),
  };
}

function specialOrdersTable({ catalog, specialOrders }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.deliveryDate, "date"),
      column(columns.customer, "text"),
      column(columns.product, "text"),
      column(columns.specialOrderUnits, "whole"),
      column(columns.value, "money"),
    ],
    rows: specialOrders
      .toSorted((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))
      .flatMap(({ deliveryDate, customerName, items }) =>
        items
          .filter(({ units }) => units > 0)
          .map((item) => [
            deliveryDate,
            customerName,
            nameIn(catalog.products, item.productId),
            item.units,
            salesValueCents([item], catalog.products) / CENTS_PER_REAL,
          ]),
      ),
  };
}

function purchasesTable({ catalog, stock, dateOf }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.date, "date"),
      column(columns.supplier, "text"),
      column(columns.ingredient, "text"),
      column(columns.packs, "whole"),
      column(columns.packPrice, "money"),
      column(columns.expectedOn, "date"),
    ],
    rows: stock.openPurchases.flatMap(({ placedAt, expectedOn, supplierId, items }) =>
      items.map(({ ingredientId, packs, packPriceCents }) => [
        dateOf(placedAt),
        nameIn(catalog.suppliers, supplierId),
        nameIn(catalog.ingredients, ingredientId),
        packs,
        packPriceCents / CENTS_PER_REAL,
        expectedOn,
      ]),
    ),
  };
}

function recipesTable({ catalog }: ExportData, { columns, water }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.product, "text"),
      column(columns.yieldUnits, "whole"),
      column(columns.ingredient, "text"),
      column(columns.recipeKilograms, "decimal"),
    ],
    rows: catalog.products.flatMap(({ name, recipe }) => [
      ...recipe.items.map(({ ingredientId, grams }) => [
        name,
        recipe.yieldUnits,
        nameIn(catalog.ingredients, ingredientId),
        grams / GRAMS_PER_KILOGRAM,
      ]),
      [name, recipe.yieldUnits, water, recipe.waterGrams / GRAMS_PER_KILOGRAM],
    ]),
  };
}

function productionTable({ catalog, history }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.deliveryDate, "date"),
      column(columns.product, "text"),
      column(columns.produced, "whole"),
      column(columns.unitCost, "money"),
      column(columns.salePrice, "money"),
    ],
    rows: history.map(({ deliveryDate, productId, producedUnits, unitCostCents, salePriceCents }) => [
      deliveryDate,
      nameIn(catalog.products, productId),
      producedUnits,
      unitCostCents / CENTS_PER_REAL,
      salePriceCents / CENTS_PER_REAL,
    ]),
  };
}

function salesTable({ catalog, history }: ExportData, { columns, pastSpecialOrders }: ExportTitles): ExportTable {
  const customers = [...catalog.customers, { id: PAST_SPECIAL_ORDERS, name: pastSpecialOrders }];
  return {
    columns: [
      column(columns.deliveryDate, "date"),
      column(columns.customer, "text"),
      column(columns.product, "text"),
      column(columns.dispatched, "whole"),
      column(columns.sold, "whole"),
      column(columns.soldValue, "money"),
    ],
    rows: history.flatMap(({ deliveryDate, productId, salePriceCents, sales }) =>
      sales.map(({ customerId, dispatchedUnits, soldUnits }) => [
        deliveryDate,
        nameIn(customers, customerId),
        nameIn(catalog.products, productId),
        dispatchedUnits,
        soldUnits,
        soldUnits === null ? null : (soldUnits * salePriceCents) / CENTS_PER_REAL,
      ]),
    ),
  };
}

function lossesTable({ catalog, pastLosses }: ExportData, titles: ExportTitles): ExportTable {
  const { columns, lossCauses, lossDestinations } = titles;
  return {
    columns: [
      column(columns.deliveryDate, "date"),
      column(columns.product, "text"),
      column(columns.lossCause, "text"),
      column(columns.destination, "text"),
      column(columns.lost, "whole"),
      column(columns.value, "money"),
    ],
    rows: pastLosses.map(({ deliveryDate, productId, cause, destination, units, lossCents }) => [
      deliveryDate,
      nameIn(catalog.products, productId),
      lossCauses[cause],
      lossDestinations[destination],
      units,
      lossCents / CENTS_PER_REAL,
    ]),
  };
}

function storeroomLossesTable({ catalog, storeroomLosses }: ExportData, titles: ExportTitles): ExportTable {
  const { columns, lossReasons, units } = titles;
  return {
    columns: [
      column(columns.date, "date"),
      column(columns.ingredient, "text"),
      column(columns.lossCause, "text"),
      column(columns.lost, "decimal"),
      column(columns.unit, "text"),
      column(columns.value, "money"),
    ],
    rows: storeroomLosses.map(({ occurredOn, ingredientId, reason, grams, lossCents }) => [
      occurredOn,
      nameIn(catalog.ingredients, ingredientId),
      lossReasons[reason],
      grams / GRAMS_PER_KILOGRAM,
      units.kilogram,
      lossCents / CENTS_PER_REAL,
    ]),
  };
}

function movementsTable({ catalog, stock, dateOf }: ExportData, titles: ExportTitles): ExportTable {
  const { columns, movements, units } = titles;
  return {
    columns: [
      column(columns.date, "date"),
      column(columns.movement, "text"),
      column(columns.item, "text"),
      column(columns.quantity, "decimal"),
      column(columns.unit, "text"),
      column(columns.value, "money"),
    ],
    rows: stock.movements.map((movement) => {
      const [item, quantity, unit] =
        "ingredientId" in movement
          ? [nameIn(catalog.ingredients, movement.ingredientId), movement.grams / GRAMS_PER_KILOGRAM, units.kilogram]
          : [nameIn(catalog.products, movement.productId), movement.units, units.unit];
      return [
        dateOf(movement.occurredAt),
        movements[movement.kind],
        item,
        quantity,
        unit,
        movement.valueCents / CENTS_PER_REAL,
      ];
    }),
  };
}

function doughsTable({ catalog, pastNights, timeOf }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.bakeDate, "date"),
      column(columns.product, "text"),
      column(columns.dough, "whole"),
      column(columns.time, "text"),
      column(columns.celsius, "decimal"),
      column(columns.pieceGrams, "whole"),
      column(columns.writtenBy, "text"),
    ],
    rows: pastNights.flatMap(({ run, floor }) => {
      const { products } = catalogOfNight(run, catalog);
      return floor.doughs.map(({ productId, number, at, celsius, pieceGrams, by }) => [
        run.productionDate,
        nameIn(products, productId),
        number,
        timeOf(at),
        celsius,
        pieceGrams,
        by,
      ]);
    }),
  };
}

function roomsTable({ pastNights, timeOf }: ExportData, { columns, rooms }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.bakeDate, "date"),
      column(columns.room, "text"),
      column(columns.time, "text"),
      column(columns.celsius, "decimal"),
    ],
    rows: pastNights.flatMap(({ run, floor }) =>
      floor.rooms.map(({ room, at, celsius }) => [run.productionDate, rooms[room], timeOf(at), celsius]),
    ),
  };
}

function racksTable({ catalog, pastNights, timeOf }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.bakeDate, "date"),
      column(columns.lot, "text"),
      column(columns.product, "text"),
      column(columns.produced, "whole"),
      column(columns.mixerTime, "text"),
      column(columns.mixerCelsius, "decimal"),
      column(columns.ovenTime, "text"),
      column(columns.ovenCelsius, "decimal"),
      column(columns.packingTime, "text"),
      column(columns.packingCelsius, "decimal"),
    ],
    rows: pastNights.flatMap((night) => {
      const { products } = catalogOfNight(night.run, catalog);
      return racksOfNight(night, products).map(({ cart, lot, units, readings }) => {
        const written = (wanted: CartStep) => {
          const reading = readings.find(({ step }) => step === wanted);
          return reading ? [timeOf(reading.at), reading.celsius] : [null, null];
        };
        const product = nameIn(products, cart.productId);
        const { productionDate } = night.run;
        return [productionDate, lot, product, units, ...written("dough"), ...written("baked"), ...written("packed")];
      });
    }),
  };
}

function stopsTable({ pastNights, timeOf }: ExportData, titles: ExportTitles): ExportTable {
  const { columns, stopAreas, stopCauses } = titles;
  return {
    columns: [
      column(columns.bakeDate, "date"),
      column(columns.place, "text"),
      column(columns.ovenNumber, "whole"),
      column(columns.stoppedAt, "text"),
      column(columns.stopCause, "text"),
      column(columns.stoppedMinutes, "whole"),
    ],
    rows: pastNights.flatMap(({ run, floor }) =>
      floor.stops.map(({ area, oven, startedAt, cause, minutes }) => [
        run.productionDate,
        stopAreas[area],
        oven,
        timeOf(startedAt),
        stopCauses[cause],
        minutes,
      ]),
    ),
  };
}

function ingredientLotsTable({ catalog, stock }: ExportData, { columns }: ExportTitles): ExportTable {
  return {
    columns: [
      column(columns.ingredient, "text"),
      column(columns.lot, "text"),
      column(columns.expiresOn, "date"),
      column(columns.leftInLot, "decimal"),
    ],
    rows: stock.lots
      .filter(({ grams }) => grams > 0)
      .map(({ ingredientId, code, expiresOn, grams }) => [
        nameIn(catalog.ingredients, ingredientId),
        code,
        expiresOn,
        grams / GRAMS_PER_KILOGRAM,
      ]),
  };
}

function column(title: string, format: ColumnFormat): SheetColumn {
  return { title, format, width: WIDTHS[format] };
}

function productColumns(products: readonly Product[]): SheetColumn[] {
  return products.map(({ name }) => ({ title: name, format: "whole", width: PRODUCT_WIDTH }));
}

function nameIn(items: readonly { id: string; name: string }[], id: string): string {
  return findById(items, id).name;
}

export function exportedValues(
  { catalog, run, plannedDeliveries, stock }: ExportData,
  kinds: readonly DataKind[],
): SheetContent {
  const values: [DataTarget, number][] = [
    ...run.orders
      .filter(({ customerId }) => isRegular(findById(catalog.customers, customerId)))
      .map(({ customerId, productId, units }): [DataTarget, number] => [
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
