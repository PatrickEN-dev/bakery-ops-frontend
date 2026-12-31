import type { IsoDate } from "@/domain/calendar";
import type { Ingredient } from "@/domain/catalog";
import type { CatalogChange } from "@/domain/catalog-change";
import type { DemoState } from "./demo-state";

export function withPriceDates<Change extends CatalogChange>(change: Change, today: IsoDate): Change {
  return {
    ...change,
    ingredients: change.ingredients?.map(({ before, after }) => ({
      before,
      after: after && { ...after, pricedOn: after.pricedOn ?? today },
    })),
  };
}

export function datePrices<State extends Pick<DemoState, "catalogItems">>(
  state: State,
  dateOf: (ingredient: Pick<Ingredient, "id" | "packPriceCents" | "pricedOn">) => IsoDate | undefined,
): State {
  const ingredients = state.catalogItems.ingredients.map((ingredient) => ({
    ...ingredient,
    pricedOn: dateOf(ingredient),
  }));
  return { ...state, catalogItems: { ...state.catalogItems, ingredients } };
}
