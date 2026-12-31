import type { Difference } from "@/components/difference-question";
import type { Ingredient } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { isDoubtfulChange } from "@/domain/unusual-change";
import type { Localization } from "@/i18n/localization";

export function describePriceDoubt(
  { messages, format }: Localization,
  before: Ingredient,
  after: Ingredient,
): Difference | null {
  const sameWeightCents = Math.round(ingredientCostCents(before, after.packGrams));
  if (!isDoubtfulChange(sameWeightCents, after.packPriceCents)) return null;
  return {
    name: messages.inventory.priceOf(after.name.trim().toLowerCase()),
    now: format.price(after.packPriceCents),
    expected: format.price(sameWeightCents),
  };
}
