import { usesIngredient, type Catalog, type Ingredient, type Product } from "./catalog";
import type { ReportedDelivery } from "./history";
import type { PlanAdjustment } from "./planning";
import { gramsOf, type ProductionRun } from "./production-run";
import type { SpecialOrder } from "./special-order";
import type { Stock } from "./stock";

type Replacement<Item> = { before: Item | null; after: Item | null };

export type CatalogChange = { product: Replacement<Product>; ingredients: Replacement<Ingredient>[] };

export type CatalogUse = {
  catalog: Pick<Catalog, "products" | "ingredients">;
  run: ProductionRun;
  planAdjustments: readonly PlanAdjustment[];
  specialOrders: readonly SpecialOrder[];
  stock: Pick<Stock, "balances" | "openPurchases" | "movements">;
  history: readonly ReportedDelivery[];
};

export function undoOfCatalogChange({ product, ingredients }: CatalogChange): CatalogChange {
  return { product: swapped(product), ingredients: ingredients.map(swapped) };
}

export function refusalOf(
  { product, ingredients }: CatalogChange,
  use: CatalogUse,
): "stale-values" | "item-in-use" | null {
  const { catalog } = use;
  const isCurrent =
    isStillThere(product, catalog.products) && ingredients.every((one) => isStillThere(one, catalog.ingredients));
  if (!isCurrent) return "stale-values";
  if (product.before && !product.after && isProductUsed(use, product.before.id)) return "item-in-use";
  const products = replaceItem(catalog.products, product.before?.id, product.after);
  const useAfter = { ...use, catalog: { ...catalog, products } };
  const isAnyIngredientUsed = ingredients.some(
    ({ before, after }) => before && !after && isIngredientUsed(useAfter, before.id),
  );
  return isAnyIngredientUsed ? "item-in-use" : null;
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

export function isIngredientUsed({ catalog, run, stock }: CatalogUse, ingredientId: string): boolean {
  const isIt = (line: { ingredientId: string }) => line.ingredientId === ingredientId;
  return (
    catalog.products.some((product) => usesIngredient(product, ingredientId)) ||
    ("recipes" in run && run.recipes.some((product) => usesIngredient(product, ingredientId))) ||
    gramsOf(stock.balances, ingredientId) !== 0 ||
    stock.openPurchases.some(({ items }) => items.some(isIt)) ||
    stock.movements.some((movement) => "ingredientId" in movement && isIt(movement))
  );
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
