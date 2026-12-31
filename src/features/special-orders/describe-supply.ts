import type { Product } from "@/domain/catalog";
import { isOnlyForSpecialOrders, type IngredientNeed, type SuggestedPurchase } from "@/domain/purchasing";
import type { Supply } from "@/domain/supply";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { describeMissingIngredients, packsInSentence } from "@/i18n/describe-purchase";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";

const MOST_INGREDIENTS_NAMED = 2;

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
  const packs = describePacksToBuy(
    localization,
    purchases.flatMap(({ needs }) => needs),
  );
  const sentences = [
    messages.specialOrders.packsToBuy(missing, packs),
    messages.buy(describeDeadline(localization, first)),
  ];
  if (first.isLate) sentences.push(messages.tooLateFor(format.weekdayInSentence(first.neededOn)));
  return sentences.join(" ");
}

function describePacksToBuy(localization: Localization, needs: readonly IngredientNeed[]): string {
  const { messages, format } = localization;
  const packs =
    needs.length > MOST_INGREDIENTS_NAMED
      ? packsInSentence(
          localization,
          needs.map(({ ingredient, packsToBuy }) => ({ ingredient, packs: packsToBuy })),
        )
      : format.list(needs.map(({ ingredient, packsToBuy }) => describePacks(localization, ingredient, packsToBuy)));
  const [first, ...others] = new Set(needs.flatMap(({ bookedBy }) => bookedBy));
  const orderCount = others.length + 1;
  const isSharedByThem = (need: IngredientNeed) => isOnlyForSpecialOrders(need) && need.bookedBy.length === orderCount;
  return first && orderCount > 1 && needs.every(isSharedByThem)
    ? messages.inventory.packsForSpecialOrders(packs, orderCount, first.customerName)
    : packs;
}
