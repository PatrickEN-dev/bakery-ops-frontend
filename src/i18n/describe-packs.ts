import type { Ingredient } from "@/domain/catalog";
import type { Localization } from "./localization";

export function describePacks({ messages, format }: Localization, ingredient: Ingredient, packs: number) {
  return messages.packSize(
    messages.packs(ingredient.packKind, packs, format.units(packs)),
    format.recipeKilograms(ingredient.packGrams),
  );
}
