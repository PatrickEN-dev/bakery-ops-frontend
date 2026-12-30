import type { Ingredient } from "@/domain/catalog";
import type { IngredientNeed } from "@/domain/purchasing";
import type { Localization } from "./localization";

export function ingredientsInSentence({ format }: Localization, ingredients: readonly Ingredient[]): string {
  return format.list(ingredients.map(({ name }) => name.toLowerCase()));
}

export function packsInSentence(
  { messages, format }: Localization,
  items: readonly { ingredient: Ingredient; packs: number }[],
): string {
  return format.list(
    items.map(({ ingredient: { name, packKind }, packs }) =>
      messages.packsOf(messages.packs(packKind, packs, format.units(packs)), name.toLowerCase()),
    ),
  );
}

export function describeCausedPurchases(
  localization: Localization,
  needs: readonly IngredientNeed[],
): string | undefined {
  const { messages, format } = localization;
  const [first] = needs;
  if (!first) return undefined;
  const ingredients = needs.map(({ ingredient }) => ingredient);
  const missing = messages.willBeMissing(needs.length, ingredientsInSentence(localization, ingredients));
  if (needs.length > 1) return missing;
  const { packsToBuy, ingredient } = first;
  return `${missing} ${messages.hasToBuy(messages.packs(ingredient.packKind, packsToBuy, format.units(packsToBuy)))}`;
}
