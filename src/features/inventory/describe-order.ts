import type { SuggestedPurchase } from "@/domain/purchasing";
import { describePacks } from "@/i18n/describe-packs";
import type { Localization } from "@/i18n/localization";

export function describeOrder(localization: Localization, { needs, neededOn }: SuggestedPurchase): string {
  const { messages, format } = localization;
  const text = messages.inventory;
  return [
    text.orderFrom(messages.bakeryName),
    ...needs.map(({ ingredient, packsToBuy }) =>
      messages.packsOf(describePacks(localization, ingredient, packsToBuy), ingredient.name.toLowerCase()),
    ),
    text.deliverBy(format.fullDate(neededOn)),
  ].join("\n");
}
