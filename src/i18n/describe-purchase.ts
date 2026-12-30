import type { IngredientNeed } from "@/domain/purchasing";
import type { Localization } from "./localization";

export function ingredientsInSentence({ format }: Localization, needs: readonly IngredientNeed[]): string {
  return format.list(needs.map(({ ingredient }) => ingredient.name.toLowerCase()));
}

export function describeCausedPurchases(
  localization: Localization,
  needs: readonly IngredientNeed[],
): string | undefined {
  const { messages, format } = localization;
  const [first] = needs;
  if (!first) return undefined;
  const missing = messages.willBeMissing(needs.length, ingredientsInSentence(localization, needs));
  if (needs.length > 1) return missing;
  const { packsToBuy, ingredient } = first;
  return `${missing} ${messages.hasToBuy(messages.packs(ingredient.packKind, packsToBuy, format.units(packsToBuy)))}`;
}
