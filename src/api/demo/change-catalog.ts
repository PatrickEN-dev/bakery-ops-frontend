import type { ChangeCatalog } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import type { Ingredient, Product } from "@/domain/catalog";
import { refusalOf, replaceItem } from "@/domain/catalog-change";
import { problemOfIngredient, problemOfProduct } from "@/domain/catalog-problems";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { gramsOf, MAX_UNITS } from "@/domain/production-run";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import type { Language } from "@/i18n/languages";
import { buildCatalog, INITIAL_ITEMS, type LocalizedName } from "./catalog-data";
import { buildHistory } from "./demand";
import {
  balancesOf,
  currentCatalog,
  idsOf,
  requireCurrentRun,
  requireKnown,
  requireWholeNumber,
  withEveryOrder,
  type DemoState,
} from "./demo-state";

type NamedItem = { id: string; name: LocalizedName };

export function changeCatalog(state: DemoState, command: ChangeCatalog): DemoState {
  const { productionDate, language, product, ingredients } = command;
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
    },
  };
  for (const { after } of ingredients) if (after) requireCompleteIngredient(changed, after);
  if (product.after) requireCompleteProduct(changed, product.after);

  const catalog = currentCatalog(changed);
  return {
    ...changed,
    run: withEveryOrder(state.run, catalog),
    openingBalances: idsOf(catalog.ingredients).map((ingredientId) => ({
      ingredientId,
      grams: gramsOf(state.openingBalances, ingredientId),
    })),
  };
}

function requireAllowed(state: DemoState, { language, product, ingredients }: ChangeCatalog): void {
  const { run, planAdjustments, specialOrders, openPurchases, movements, catalogItems } = state;
  const refusal = refusalOf(
    { product, ingredients },
    {
      catalog: buildCatalog(language, catalogItems),
      run,
      planAdjustments,
      specialOrders,
      stock: { balances: balancesOf(state), openPurchases, movements },
      history: buildHistory(run.productionDate, buildCatalog("en")),
    },
  );
  if (refusal) throw new ApiError(refusal);
  const keepsIds = [product, ...ingredients].every(({ before, after }) => !before || !after || before.id === after.id);
  const changedIds = idsOf(ingredients.flatMap(({ before, after }) => before ?? after ?? []));
  const isRepeated = new Set(changedIds).size < changedIds.length;
  if (!keepsIds || isRepeated) throw new ApiError("unknown-item");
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

function requireNoProblem(problem: string | null): void {
  if (problem !== null) throw new ApiError(problem === "name-taken" ? "name-taken" : "incomplete-item");
}

function otherNames(items: readonly NamedItem[], id: string): string[] {
  return items.filter((item) => item.id !== id).flatMap(({ name }) => Object.values(name));
}
