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
import { bakeryDateOf, isRealDate } from "@/domain/calendar";
import {
  NOTHING_REPLACED,
  refusalOf,
  replaceItem,
  replaceItems,
  reweighedIds,
  type AllergenChange,
  type Replacement,
  type ShelfLifeChange,
} from "@/domain/catalog-change";
import {
  MAX_ADDRESS_LENGTH,
  problemOfCustomer,
  problemOfIngredient,
  problemOfProduct,
  problemOfSupplier,
} from "@/domain/catalog-problems";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { MAX_MIXING_MINUTES } from "@/domain/dough";
import { ALLERGENS, MAX_SHELF_LIFE_DAYS } from "@/domain/plant";
import { MAX_UNITS } from "@/domain/production-run";
import { MAX_STOCK_GRAMS, type OpenPurchase } from "@/domain/stock";
import type { Language } from "@/i18n/languages";
import { applyChanges } from "./apply-changes";
import { buildCatalog, INITIAL_ITEMS, type LocalizedName } from "./catalog-data";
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
import { reportedHistory } from "./leftovers";

type NamedItem = { id: string; name: LocalizedName };

export function changeCatalog(state: DemoState, command: ChangeCatalog, occurredAt: string): DemoState {
  const { productionDate, language, product = NOTHING_REPLACED, customer = NOTHING_REPLACED } = command;
  const { ingredients = [], suppliers = [], allergens = [], shelfLives = [], numbers = [] } = command;
  requireCurrentRun(state, productionDate);
  requireAllowed(state, command);
  const reweighed = reweighedIds(ingredients);
  const isReweighed = ({ items }: Pick<OpenPurchase, "items">) =>
    items.some(({ ingredientId }) => reweighed.includes(ingredientId));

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
    plant: {
      ...state.plant,
      allergens: withFacts(
        state.plant.allergens,
        allergens.map(({ ingredientId, after }) => [ingredientId, after]),
      ),
      shelfLifeDays: withFacts(
        state.plant.shelfLifeDays,
        shelfLives.map(({ productId, after }) => [productId, after]),
      ),
    },
    cancelledPurchases: state.cancelledPurchases.filter((purchase) => !isReweighed(purchase)),
    receipts: state.receipts.filter(({ purchase }) => !isReweighed(purchase)),
    nextItemNumber: state.nextItemNumber + suppliers.length + 1,
  };
  for (const { after } of suppliers) if (after) requireCompleteSupplier(changed, after);
  for (const { after } of ingredients) if (after) requireCompleteIngredient(changed, after, occurredAt);
  if (product.after) requireCompleteProduct(changed, product.after);
  if (customer.after) requireCompleteCustomer(changed, customer.after);
  requireKnownAllergens(changed, allergens);
  requireAcceptedShelfLives(changed, shelfLives);

  const catalog = currentCatalog(changed);
  const complete: DemoState = {
    ...changed,
    run: withEveryOrder(state.run, catalog),
  };
  const pricedBefore = currentCatalog(state).ingredients;
  return applyChanges(complete, { productionDate, changes: numbers }, occurredAt, pricedBefore);
}

function requireAllowed(state: DemoState, { language, ...change }: ChangeCatalog): void {
  const { planAdjustments, specialOrders, openPurchases, receipts, movements, catalogItems, plant } = state;
  const refusal = refusalOf(change, {
    catalog: buildCatalog(language, catalogItems),
    run: currentRun(state),
    planAdjustments,
    specialOrders,
    stock: { balances: balancesOf(state), openPurchases, receipts, movements },
    history: reportedHistory(state),
    plant,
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

function withFacts<Value>(
  facts: Record<string, Value>,
  changes: readonly (readonly [id: string, after: Value | null])[],
): Record<string, Value> {
  const removed = changes.flatMap(([id, after]) => (after === null ? id : []));
  const changed = changes.flatMap(([id, after]) => (after === null ? [] : [[id, after] as const]));
  const kept = Object.entries(facts).filter(([id]) => !removed.includes(id));
  return { ...Object.fromEntries(kept), ...Object.fromEntries(changed) };
}

function localizedName(
  initialItems: readonly NamedItem[],
  { id, name }: { id: string; name: string },
  language: Language,
): LocalizedName {
  const initial = initialItems.find((item) => item.id === id);
  return initial?.name[language] === name ? initial.name : { en: name, "pt-BR": name };
}

function requireCompleteIngredient(state: DemoState, ingredient: Ingredient, occurredAt: string): void {
  requireKnown([ingredient.supplierId], idsOf(currentCatalog(state).suppliers));
  requireNoProblem(problemOfIngredient(ingredient, otherNames(state.catalogItems.ingredients, ingredient.id)));
  requireWholeNumber(ingredient.packGrams, MAX_STOCK_GRAMS);
  requireWholeNumber(ingredient.packPriceCents, MAX_PRICE_CENTS);
  const { pricedOn } = ingredient;
  if (pricedOn && (!isRealDate(pricedOn) || pricedOn > bakeryDateOf(new Date(occurredAt)))) {
    throw new ApiError("invalid-number");
  }
}

function requireKnownAllergens(state: DemoState, changes: readonly AllergenChange[]): void {
  const marked = changes.filter(({ after }) => after !== null);
  requireKnown(
    marked.map(({ ingredientId }) => ingredientId),
    idsOf(state.catalogItems.ingredients),
  );
  for (const { after } of marked) requireKnown([...(after ?? [])], [...ALLERGENS]);
}

function requireAcceptedShelfLives(state: DemoState, changes: readonly ShelfLifeChange[]): void {
  const kept = changes.filter(({ after }) => after !== null);
  requireKnown(
    kept.map(({ productId }) => productId),
    idsOf(state.catalogItems.products),
  );
  for (const { after } of kept) {
    if (after === 0) throw new ApiError("invalid-number");
    requireWholeNumber(after ?? 0, MAX_SHELF_LIFE_DAYS);
  }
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
  requireWholeNumber(product.recipe.mixingMinutes ?? 0, MAX_MIXING_MINUTES);
  requireWholeNumber(product.salePriceCents, MAX_PRICE_CENTS);
}

function requireCompleteSupplier({ catalogItems: { suppliers } }: DemoState, supplier: Supplier): void {
  requireNoProblem(problemOfSupplier(supplier, suppliers));
  requireWholeNumber(supplier.leadDays, MAX_LEAD_DAYS);
}

function requireCompleteCustomer({ catalogItems: { customers } }: DemoState, customer: Customer): void {
  const { id, shortName, segment, address = "" } = customer;
  requireNoProblem(problemOfCustomer(customer, customers) ?? problemOfCustomer({ id, name: shortName }, customers));
  requireKnown([segment], [...REGULAR_SEGMENTS]);
  if (address.length > MAX_ADDRESS_LENGTH) throw new ApiError("incomplete-item");
}

function requireNoProblem(problem: string | null): void {
  if (problem !== null) throw new ApiError(problem === "name-taken" ? "name-taken" : "incomplete-item");
}

function otherNames(items: readonly NamedItem[], id: string): string[] {
  return items.filter((item) => item.id !== id).flatMap(({ name }) => Object.values(name));
}
