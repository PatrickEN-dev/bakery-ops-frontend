import { findById, type Ingredient } from "@/domain/catalog";
import type { RecipeDifference } from "@/domain/night-path";
import type { IngredientUse } from "@/domain/production-run";
import type { Localization } from "./localization";

export function describeAboveRecipe(
  localization: Localization,
  { costliest, others, costCents }: RecipeDifference,
  ingredients: readonly Ingredient[],
): { fact: string; worth: string } {
  const text = localization.messages.production;
  const value = localization.format.roundedPrice(costCents);
  return {
    fact: text.aboveRecipe(describeIngredientUse(localization, costliest, ingredients)),
    worth: others.length === 0 ? text.worth(value) : text.worthWithOthers(value),
  };
}

export function describeIngredientUse(
  { messages, format }: Localization,
  { ingredientId, grams }: IngredientUse,
  ingredients: readonly Ingredient[],
): string {
  const { name } = findById(ingredients, ingredientId);
  return messages.packsOf(messages.kilograms(format.roundedKilograms(grams)), name.toLowerCase());
}
