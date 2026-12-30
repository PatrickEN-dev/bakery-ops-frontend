import type { IsoDate } from "@/domain/calendar";
import type { Ingredient } from "@/domain/catalog";
import type { SuggestedPurchase } from "@/domain/purchasing";
import { describeDeadline } from "./describe-deadline";
import type { Localization } from "./localization";

export function describeShortNight(
  localization: Localization,
  ingredients: readonly Ingredient[],
  productionDate: IsoDate,
): string {
  const { messages, format } = localization;
  return messages.cannotStart(
    ingredients.length,
    ingredientsInSentence(localization, ingredients),
    format.weekdayInSentence(productionDate),
  );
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

export function describeSuggestedPurchases(
  localization: Localization,
  purchases: readonly SuggestedPurchase[],
): string {
  const ingredients = ingredientsOf(purchases);
  return localization.messages.toBuy(ingredients.length, ingredientsInSentence(localization, ingredients));
}

export function describeMissingIngredients(
  localization: Localization,
  purchases: readonly SuggestedPurchase[],
): string {
  const ingredients = ingredientsOf(purchases);
  return localization.messages.notEnough(ingredients.length, ingredientsInSentence(localization, ingredients));
}

export function describeCausedPurchases(
  localization: Localization,
  purchases: readonly SuggestedPurchase[],
): string | undefined {
  const { messages, format } = localization;
  const [first] = purchases;
  const [need, ...others] = purchases.flatMap(({ needs }) => needs);
  if (!first || !need) return undefined;
  const ingredients = ingredientsOf(purchases);
  const missing = messages.willBeMissing(ingredients.length, ingredientsInSentence(localization, ingredients));
  if (others.length > 0) return missing;
  const packs = messages.packs(need.ingredient.packKind, need.packsToBuy, format.units(need.packsToBuy));
  const sentences = [missing, messages.hasToBuy(packs, describeDeadline(localization, first))];
  if (first.isLate) sentences.push(messages.tooLateFor(format.weekdayInSentence(first.neededOn)));
  return sentences.join(" ");
}

function ingredientsInSentence({ format }: Localization, ingredients: readonly Ingredient[]): string {
  return format.list(ingredients.map(({ name }) => name.toLowerCase()));
}

function ingredientsOf(purchases: readonly SuggestedPurchase[]): Ingredient[] {
  return purchases.flatMap(({ needs }) => needs.map(({ ingredient }) => ingredient));
}
