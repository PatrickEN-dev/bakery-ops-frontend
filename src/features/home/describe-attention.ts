import type { findAttention } from "@/domain/attention";
import { findById, type Catalog } from "@/domain/catalog";
import { totalUnits, type ProductQuantity } from "@/domain/production-run";
import { isOnlyForSpecialOrders, neededDays, shelfDays } from "@/domain/purchasing";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { describeShortNight, describeSuggestedPurchases } from "@/i18n/describe-purchase";
import { describeQuantities } from "@/i18n/describe-quantities";
import { describeAboveRecipe } from "@/i18n/describe-recipe-difference";
import type { Localization } from "@/i18n/localization";

type AttentionItem = ReturnType<typeof findAttention>[number];

type AttentionRow = {
  fact: string;
  reason: string;
  page: "/orders" | "/production" | "/inventory" | "/production/next-nights";
  item?: string;
  isUrgent?: boolean;
};

export function describeAttention(
  localization: Localization,
  attention: AttentionItem,
  catalog: Catalog,
  deliveryDays: string,
): AttentionRow {
  const { messages, format } = localization;
  const text = messages.home;
  const describe = (quantities: readonly ProductQuantity[]) =>
    describeQuantities(localization, quantities, catalog.products);
  const customerName = (id: string) => findById(catalog.customers, id).name;
  const shortNames = (customers: readonly { customerId: string }[]) =>
    text.names(format.list(customers.map(({ customerId }) => findById(catalog.customers, customerId).shortName)));

  switch (attention.kind) {
    case "short-delivery": {
      const { deliveries } = attention;
      const [first, ...others] = deliveries;
      if (!first || others.length > 0) {
        return { fact: text.manyGotLess(deliveries.length), reason: shortNames(deliveries), page: "/orders" };
      }
      const names = first.missing.map(({ productId }) => findById(catalog.products, productId).name);
      return {
        fact: text.gotLess(customerName(first.customerId), describe(first.missing)),
        reason: text.missingProducts(names.length, format.list(names)),
        page: "/orders",
        item: first.customerId,
      };
    }
    case "above-recipe": {
      const { fact, worth } = describeAboveRecipe(localization, attention.difference, catalog.ingredients);
      return { fact, reason: worth, page: "/production" };
    }
    case "late-arrival":
      return {
        fact: describeShortNight(localization, attention.ingredients, attention.productionDate),
        reason: messages.inventory.waitingForPurchase,
        page: "/inventory",
        isUrgent: true,
      };
    case "short-stock": {
      const { purchases, mostUrgent } = attention;
      return {
        fact: describeSuggestedPurchases(localization, purchases),
        reason: describeUrgency(localization, attention),
        page: "/inventory",
        isUrgent: mostUrgent.isDueToday,
      };
    }
    case "unusual-orders": {
      const { orders, holiday } = attention;
      const [first, ...others] = orders;
      if (!first || others.length > 0) {
        return {
          fact: text.manyUnusual(orders.length),
          reason: holiday ? text.becauseOfHoliday(format.weekday(holiday)) : shortNames(orders),
          page: "/orders",
        };
      }
      const { customerId, quantities, usualUnits, difference } = first;
      const name = customerName(customerId);
      const link = { page: "/orders", item: customerId } as const;
      if (totalUnits(quantities) === 0) {
        return {
          fact: text.orderedNothing(name),
          reason: text.usualIs(format.units(usualUnits ?? 0), deliveryDays),
          ...link,
        };
      }
      return {
        fact: text.orderedUnusual(
          name,
          difference?.direction ?? "level",
          format.wholePercent(Math.abs(difference?.rate ?? 0)),
        ),
        reason: text.unitsAgainstUsual(describe(quantities), format.units(usualUnits ?? 0), deliveryDays),
        ...link,
      };
    }
    case "special-day": {
      const { occasion, deliveryDate, productionDate, quantities } = attention;
      const weekday = format.weekday(deliveryDate);
      return {
        fact: occasion === "holiday" ? text.holiday(weekday, format.dayAndMonth(deliveryDate)) : text.payday(weekday),
        reason: occasion === "holiday" ? text.holidayPlan(describe(quantities)) : text.paydayPlan(describe(quantities)),
        page: "/production/next-nights",
        item: productionDate,
      };
    }
  }
}

function describeUrgency(
  localization: Localization,
  { purchases, mostUrgent }: Extract<AttentionItem, { kind: "short-stock" }>,
): string {
  const { messages, format } = localization;
  const text = messages.home;
  const [need, ...others] = purchases.flatMap(({ needs }) => needs);
  if (!need || others.length > 0) {
    return text.firstDeadline(mostUrgent.isDueToday ? messages.today : format.dateInSentence(mostUrgent.orderBy));
  }
  const buy = messages.buy(describeDeadline(localization, mostUrgent, format.weekdayInSentence));
  const [specialOrder] = need.bookedBy;
  if (specialOrder && isOnlyForSpecialOrders(need)) {
    const packs = describePacks(localization, need.ingredient, need.packsToBuy);
    return `${text.packsForSpecialOrders(packs, need.bookedBy.length, specialOrder.customerName)} ${buy}`;
  }
  const lastingDays = shelfDays(need);
  return lastingDays === null ? buy : `${text.lasts(lastingDays, neededDays(need))} ${buy}`;
}
