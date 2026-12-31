import type { ChangeCatalog } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import {
  MAX_LEAD_DAYS,
  REGULAR_SEGMENTS,
  type Customer,
  type Ingredient,
  type Product,
  type Supplier,
} from "@/domain/catalog";
import { NOTHING_REPLACED, refusalOf, replaceItem, replaceItems, type Replacement } from "@/domain/catalog-change";
import { problemOfCustomer, problemOfIngredient, problemOfProduct, problemOfSupplier } from "@/domain/catalog-problems";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { gramsOf, MAX_UNITS } from "@/domain/production-run";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import type { Language } from "@/i18n/languages";
import { applyChanges } from "./apply-changes";
import { buildCatalog, INITIAL_ITEMS, type LocalizedName } from "./catalog-data";
import { buildHistory } from "./demand";
import {
  balancesOf,
  currentCatalog,
  currentRun,
  idsOf,
  requireCurrentRun,
  requireKnown,
  requireWholeNumber,
  withEveryOrder,
  type DemoState,
} from "./demo-state";

type NamedItem = { id: string; name: LocalizedName };

export function changeCatalog(state: DemoState, command: ChangeCatalog, occurredAt: string): DemoState {
  const { productionDate, language, product = NOTHING_REPLACED, customer = NOTHING_REPLACED } = command;
  const { ingredients = [], suppliers = [], numbers = [] } = command;
  requireCurrentRun(state, productionDate);
  requireAllowed(state, command);

  const changed: DemoState = {
    ...state,
    catalogItems: {
      products: replaceItem(
        state.catalogItems.products,
        product.before?.id,
        product.after && { ...product.after, name: localizedName(INITIAL_ITEMS.products, product.after, language) },
      ),
      ingredients: ingredients.reduce(
        (items, { before, after }) =>
          replaceItem(
            items,
            before?.id,
            after && { ...after, name: localizedName(INITIAL_ITEMS.ingredients, after, language) },
          ),
        state.catalogItems.ingredients,
      ),
      suppliers: replaceItems(state.catalogItems.suppliers, suppliers),
      customers: replaceItem(state.catalogItems.customers, customer.before?.id, customer.after),
    },
    nextItemNumber: state.nextItemNumber + suppliers.length + 1,
  };
  for (const { after } of suppliers) if (after) requireCompleteSupplier(changed, after);
  for (const { after } of ingredients) if (after) requireCompleteIngredient(changed, after);
  if (product.after) requireCompleteProduct(changed, product.after);
  if (customer.after) requireCompleteCustomer(changed, customer.after);

  const catalog = currentCatalog(changed);
  const complete: DemoState = {
    ...changed,
    run: withEveryOrder(state.run, catalog),
    openingBalances: idsOf(catalog.ingredients).map((ingredientId) => ({
      ingredientId,
      grams: gramsOf(state.openingBalances, ingredientId),
    })),
  };
  return applyChanges(complete, { productionDate, changes: numbers }, occurredAt);
}

function requireAllowed(state: DemoState, { language, ...change }: ChangeCatalog): void {
  const { run, planAdjustments, specialOrders, openPurchases, receipts, movements, catalogItems } = state;
  const refusal = refusalOf(change, {
    catalog: buildCatalog(language, catalogItems),
    run: currentRun(state),
    planAdjustments,
    specialOrders,
    stock: { balances: balancesOf(state), openPurchases, receipts, movements },
    history: buildHistory(run.productionDate, buildCatalog("en")),
  });
  if (refusal) throw new ApiError(refusal);
  const { product = NOTHING_REPLACED, customer = NOTHING_REPLACED, ingredients = [], suppliers = [] } = change;
  const keepsIds = [product, customer, ...ingredients, ...suppliers].every(
    ({ before, after }) => !before || !after || before.id === after.id,
  );
  const isRepeated = (replacements: readonly Replacement<{ id: string }>[]) => {
    const ids = idsOf(replacements.flatMap(({ before, after }) => before ?? after ?? []));
    return new Set(ids).size < ids.length;
  };
  if (!keepsIds || isRepeated(ingredients) || isRepeated(suppliers)) throw new ApiError("unknown-item");
}

function localizedName(
  initialItems: readonly NamedItem[],
  { id, name }: { id: string; name: string },
  language: Language,
): LocalizedName {
  const initial = initialItems.find((item) => item.id === id);
  return initial?.name[language] === name ? initial.name : { en: name, "pt-BR": name };
}

function requireCompleteIngredient(state: DemoState, ingredient: Ingredient): void {
  requireKnown([ingredient.supplierId], idsOf(currentCatalog(state).suppliers));
  requireNoProblem(problemOfIngredient(ingredient, otherNames(state.catalogItems.ingredients, ingredient.id)));
  requireWholeNumber(ingredient.packGrams, MAX_STOCK_GRAMS);
  requireWholeNumber(ingredient.packPriceCents, MAX_PRICE_CENTS);
}

function requireCompleteProduct(state: DemoState, product: Product): void {
  const { items, yieldUnits, waterGrams } = product.recipe;
  requireKnown(
    items.map(({ ingredientId }) => ingredientId),
    idsOf(currentCatalog(state).ingredients),
  );
  requireNoProblem(problemOfProduct(product, otherNames(state.catalogItems.products, product.id))?.kind ?? null);
  for (const grams of [waterGrams, ...items.map((item) => item.grams)]) requireWholeNumber(grams, MAX_STOCK_GRAMS);
  for (const units of [yieldUnits, product.bakedGrams, product.orderStep]) requireWholeNumber(units, MAX_UNITS);
  requireWholeNumber(product.salePriceCents, MAX_PRICE_CENTS);
}

function requireCompleteSupplier({ catalogItems: { suppliers } }: DemoState, supplier: Supplier): void {
  requireNoProblem(problemOfSupplier(supplier, suppliers));
  requireWholeNumber(supplier.leadDays, MAX_LEAD_DAYS);
}

function requireCompleteCustomer({ catalogItems: { customers } }: DemoState, customer: Customer): void {
  const { id, shortName, segment } = customer;
  requireNoProblem(problemOfCustomer(customer, customers) ?? problemOfCustomer({ id, name: shortName }, customers));
  requireKnown([segment], [...REGULAR_SEGMENTS]);
}

function requireNoProblem(problem: string | null): void {
  if (problem !== null) throw new ApiError(problem === "name-taken" ? "name-taken" : "incomplete-item");
}

function otherNames(items: readonly NamedItem[], id: string): string[] {
  return items.filter((item) => item.id !== id).flatMap(({ name }) => Object.values(name));
}
