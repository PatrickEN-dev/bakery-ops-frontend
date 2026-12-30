import type { Product } from "@/domain/catalog";
import type { SuggestedPurchase } from "@/domain/purchasing";
import type { Supply } from "@/domain/supply";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { describeMissingIngredients } from "@/i18n/describe-purchase";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";

export function needsAttention(supply: Supply): boolean {
  return supply.kind === "to-buy" || (supply.kind === "on-the-way" && supply.isLate);
}

export function describeSupply(localization: Localization, supply: Supply, products: readonly Product[]): string {
  const { messages, format } = localization;
  const text = messages.specialOrders;
  switch (supply.kind) {
    case "in-stock":
      return text.everythingIsHere;
    case "on-the-way": {
      const names = supply.ingredients.map(({ name }, index) => (index === 0 ? name : name.toLowerCase()));
      const onDay = messages.onDay(format.weekdayInSentence(supply.on));
      return text.arrives(names.length, format.list(names), onDay, supply.isLate);
    }
    case "to-buy":
      return describeMissingIngredients(localization, supply.purchases);
    case "later":
      return text.buyingStarts(format.dayAndMonth(supply.from));
    case "in-production":
      return text.inProduction;
    case "shipped":
      return supply.missing.length > 0
        ? text.shippedWithLess(describeQuantities(localization, supply.missing, products))
        : text.shipped;
  }
}

export function describeWhatToBuy(localization: Localization, purchases: readonly SuggestedPurchase[]): string {
  const { messages, format } = localization;
  const missing = describeMissingIngredients(localization, purchases);
  const [first] = purchases;
  if (!first) return missing;
  const packs = purchases.flatMap(({ needs }) =>
    needs.map(({ ingredient, packsToBuy }) => describePacks(localization, ingredient, packsToBuy)),
  );
  const sentences = [
    messages.specialOrders.packsToBuy(missing, format.list(packs)),
    messages.buy(describeDeadline(localization, first)),
  ];
  if (first.isLate) sentences.push(messages.tooLateFor(format.weekdayInSentence(first.neededOn)));
  return sentences.join(" ");
}
