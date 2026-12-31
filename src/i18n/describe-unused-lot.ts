import type { UnusedLot } from "@/domain/lots";
import { GRAMS_PER_KILOGRAM } from "@/domain/units";
import type { Localization } from "./localization";

const SPOKEN_GRAMS = 100;

export function describeUnusedLot(
  { messages, format }: Localization,
  { lot: { expiresOn }, grams, isExpired }: UnusedLot,
): string {
  const text = messages.ingredientLots;
  const kilograms = messages.kilograms(format.recipeKilograms(Math.round(grams / SPOKEN_GRAMS) * SPOKEN_GRAMS));
  const onDay = messages.onDay(format.dateInSentence(expiresOn ?? ""));
  return isExpired
    ? text.hasExpired(grams / GRAMS_PER_KILOGRAM, kilograms, onDay)
    : text.willNotBeUsed(grams / GRAMS_PER_KILOGRAM, kilograms, onDay);
}
