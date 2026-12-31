import { usesIngredient, type Catalog, type Customer, type Ingredient, type Product, type Supplier } from "./catalog";
import { currentValue, isLocked, reversed, type DataChange } from "./data-change";
import { hasSales, type ReportedDelivery } from "./history";
import type { PlanAdjustment } from "./planning";
import type { Allergen, Plant } from "./plant";
import { gramsOf, type ProductionRun } from "./production-run";
import type { SpecialOrder } from "./special-order";
import { isOnTheWay, type Stock } from "./stock";

export type Replacement<Item> = { before: Item | null; after: Item | null };

export type AllergenChange = Replacement<Allergen[]> & { ingredientId: string };

export type ShelfLifeChange = Replacement<number> & { productId: string };

export type CatalogChange = {
  product?: Replacement<Product>;
  customer?: Replacement<Customer>;
  ingredients?: Replacement<Ingredient>[];
  suppliers?: Replacement<Supplier>[];
  allergens?: AllergenChange[];
  shelfLives?: ShelfLifeChange[];
  numbers?: DataChange[];
};

export const NOTHING_REPLACED = { before: null, after: null };

export type CatalogUse = {
  catalog: Pick<Catalog, "products" | "ingredients" | "suppliers" | "customers">;
  run: ProductionRun;
  planAdjustments: readonly PlanAdjustment[];
  specialOrders: readonly SpecialOrder[];
  stock: Pick<Stock, "balances" | "openPurchases" | "receipts" | "movements">;
  history: readonly ReportedDelivery[];
  plant: Pick<Plant, "allergens" | "shelfLifeDays">;
};

export function undoOfCatalogChange({
  product,
  customer,
  ingredients,
  suppliers,
  allergens,
  shelfLives,
  numbers,
}: CatalogChange): CatalogChange {
  return {
    product: product && swapped(product),
    customer: customer && swapped(customer),
    ingredients: ingredients?.map(swapped),
    suppliers: suppliers?.map(swapped),
    allergens: allergens?.map((change) => ({ ...change, ...swapped(change) })),
    shelfLives: shelfLives?.map((change) => ({ ...change, ...swapped(change) })),
    numbers: numbers?.map(reversed),
  };
}

export function refusalOf(
  {
    product = NOTHING_REPLACED,
    customer = NOTHING_REPLACED,
    ingredients = [],
    suppliers = [],
    allergens = [],
    shelfLives = [],
    numbers = [],
  }: CatalogChange,
  use: CatalogUse,
): "run-locked" | "stale-values" | "item-in-use" | "pack-on-the-way" | null {
  const { catalog, run, planAdjustments, stock, history, plant } = use;
  if (numbers.some(({ target }) => isLocked(target, run))) return "run-locked";
  const data = { catalog, run, planAdjustments, balances: stock.balances, history };
  const isCurrent =
    isStillThere(product, catalog.products) &&
    isStillThere(customer, catalog.customers) &&
    ingredients.every((one) => isStillThere(one, catalog.ingredients)) &&
    suppliers.every((one) => isStillThere(one, catalog.suppliers)) &&
    allergens.every(({ ingredientId, before }) => isSameValue(plant.allergens[ingredientId] ?? null, before)) &&
    shelfLives.every(({ productId, before }) => (plant.shelfLifeDays[productId] ?? null) === before) &&
    numbers.every(({ target, from }) => currentValue(data, target) === from);
  if (!isCurrent) return "stale-values";
  if (reweighedIds(ingredients).some((id) => isOnTheWay(id, stock.openPurchases))) return "pack-on-the-way";
  if (customer.before && !customer.after && isCustomerUsed(use, customer.before.id)) return "item-in-use";
  if (product.before && !product.after && isProductUsed(use, product.before.id)) return "item-in-use";
  const products = replaceItem(catalog.products, product.before?.id, product.after);
  const useAfter = {
    ...use,
    catalog: { ...catalog, products, ingredients: replaceItems(catalog.ingredients, ingredients) },
  };
  const isAnyIngredientUsed = ingredients.some(
    ({ before, after }) => before && !after && isIngredientUsed(useAfter, before.id),
  );
  const isAnySupplierUsed = suppliers.some(
    ({ before, after }) => before && !after && isSupplierUsed(useAfter, before.id),
  );
  return isAnyIngredientUsed || isAnySupplierUsed ? "item-in-use" : null;
}

export function reweighedIds(ingredients: readonly Replacement<Ingredient>[]): string[] {
  return ingredients.flatMap(({ before, after }) =>
    before && after && before.packGrams !== after.packGrams ? [before.id] : [],
  );
}

export function specialOrdersOf(productId: string, specialOrders: readonly SpecialOrder[]): SpecialOrder[] {
  return specialOrders.filter(({ items }) => items.some((item) => item.productId === productId && item.units > 0));
}

export function isProductUsed(
  { run, planAdjustments, specialOrders, stock, history }: CatalogUse,
  productId: string,
): boolean {
  const isIt = (line: { productId: string }) => line.productId === productId;
  return (
    run.orders.some((order) => isIt(order) && order.units > 0) ||
    ("recipes" in run && run.recipes.some(isIt)) ||
    planAdjustments.some(isIt) ||
    specialOrdersOf(productId, specialOrders).length > 0 ||
    stock.movements.some((movement) => "productId" in movement && isIt(movement)) ||
    history.some(isIt)
  );
}

export function isCustomerUsed(
  { run, history, specialOrders }: Pick<CatalogUse, "run" | "history" | "specialOrders">,
  customerId: string,
): boolean {
  const isInTheNight = run.orders.some(
    (order) => order.customerId === customerId && (order.units > 0 || run.stage !== "open"),
  );
  const isInASpecialOrder = specialOrders.some(({ usualOrder }) => usualOrder?.customerId === customerId);
  return isInTheNight || isInASpecialOrder || hasSales(history, customerId);
}

export function isIngredientUsed({ catalog, run, stock }: CatalogUse, ingredientId: string): boolean {
  const isIt = (line: { ingredientId: string }) => line.ingredientId === ingredientId;
  return (
    catalog.products.some((product) => usesIngredient(product, ingredientId)) ||
    ("recipes" in run && run.recipes.some((product) => usesIngredient(product, ingredientId))) ||
    gramsOf(stock.balances, ingredientId) !== 0 ||
    isOnTheWay(ingredientId, stock.openPurchases) ||
    stock.movements.some((movement) => "ingredientId" in movement && isIt(movement))
  );
}

function isSupplierUsed({ catalog, stock }: CatalogUse, supplierId: string): boolean {
  const isIt = (line: { supplierId: string }) => line.supplierId === supplierId;
  return (
    catalog.ingredients.some(isIt) ||
    stock.openPurchases.some(isIt) ||
    stock.receipts.some(({ purchase }) => isIt(purchase)) ||
    stock.movements.some((movement) => "supplierId" in movement && movement.supplierId === supplierId)
  );
}

export function replaceItems<Item extends { id: string }>(
  items: readonly Item[],
  replacements: readonly Replacement<Item>[],
): Item[] {
  return replacements.reduce((changed, { before, after }) => replaceItem(changed, before?.id, after), [...items]);
}

export function replaceItem<Item extends { id: string }>(
  items: readonly Item[],
  replacedId: string | undefined,
  after: Item | null,
): Item[] {
  if (replacedId === undefined) return after ? [...items, after] : [...items];
  return items.flatMap((item) => (item.id === replacedId ? (after ?? []) : item));
}

function swapped<Item>({ before, after }: Replacement<Item>): Replacement<Item> {
  return { before: after, after: before };
}

function isStillThere<Item extends { id: string }>(
  { before, after }: Replacement<Item>,
  items: readonly Item[],
): boolean {
  const id = before?.id ?? after?.id;
  return isSameValue(items.find((item) => item.id === id) ?? null, before);
}

function isSameValue(first: unknown, second: unknown): boolean {
  if (typeof first !== "object" || typeof second !== "object" || first === null || second === null) {
    return first === second;
  }
  const entries = Object.entries(first);
  return (
    entries.length === Object.keys(second).length &&
    entries.every(([key, value]) => isSameValue(value, Reflect.get(second, key)))
  );
}
