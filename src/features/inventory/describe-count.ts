import type { Ingredient } from "@/domain/catalog";
import type { Localization } from "@/i18n/localization";

export function describeCount(
  { messages, format }: Localization,
  { packKind, packGrams }: Ingredient,
  typedGrams: number | null,
): string {
  const text = messages.inventory;
  const inKilograms = (grams: number) => messages.kilograms(format.recipeKilograms(grams));
  const inPacks = (packs: number) => messages.packs(packKind, packs, format.units(packs));
  if (!typedGrams) return text.countHint(inPacks(1), inKilograms(packGrams));
  const packs = Math.floor(typedGrams / packGrams);
  if (packs === 0) return text.lessThanOnePack(inKilograms(typedGrams), inPacks(1));
  const restGrams = typedGrams % packGrams;
  return text.countInPacks(inKilograms(typedGrams), inPacks(packs), restGrams > 0 ? inKilograms(restGrams) : null);
}
