import type { findAttention } from "@/domain/attention";
import { findById, type Catalog } from "@/domain/catalog";
import { stockCoverage } from "@/domain/purchasing";
import { ingredientsInSentence, packsInSentence } from "@/i18n/describe-purchase";
import { describeAboveRecipe } from "@/i18n/describe-recipe-difference";
import { describeUnits } from "@/i18n/describe-units";
import type { Localization } from "@/i18n/localization";

const MOST_ITEMS_IN_SENTENCE = 2;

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
      const breads = first.productIds.map((id) => findById(catalog.products, id).name);
      return {
        fact: text.gotLess(customerName(first.customerId), describeUnits(localization, first.missingUnits)),
        reason: text.missingBreads(breads.length, format.list(breads)),
        page: "/orders",
        item: first.customerId,
      };
    }
    case "above-recipe": {
      const { fact, worth } = describeAboveRecipe(localization, attention.difference, catalog.ingredients);
      return { fact, reason: worth, page: "/production" };
    }
    case "short-stock": {
      const { needs } = attention;
      const [first, ...others] = needs;
      const coverage = first && others.length === 0 ? stockCoverage(first) : null;
      const ingredients = needs.map(({ ingredient }) => ingredient);
      return {
        fact: messages.isMissing(needs.length, ingredientsInSentence(localization, ingredients)),
        reason: coverage ? messages.lasts(coverage.lastingDays, coverage.neededDays) : text.stockIsShortForTheWeek,
        page: "/inventory",
        isUrgent: true,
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
      const { customerId, units, usualUnits, difference } = first;
      const name = customerName(customerId);
      const link = { page: "/orders", item: customerId } as const;
      if (units === 0) {
        return {
          fact: text.orderedNothing(name),
          reason: text.usualIs(describeUnits(localization, usualUnits ?? 0), deliveryDays),
          ...link,
        };
      }
      return {
        fact: text.orderedUnusual(
          name,
          difference?.direction ?? "level",
          format.wholePercent(Math.abs(difference?.rate ?? 0)),
        ),
        reason: text.unitsAgainstUsual(describeUnits(localization, units), format.units(usualUnits ?? 0), deliveryDays),
        ...link,
      };
    }
    case "special-day": {
      const { occasion, deliveryDate, productionDate, units } = attention;
      const weekday = format.weekday(deliveryDate);
      return {
        fact: occasion === "holiday" ? text.holiday(weekday, format.dayAndMonth(deliveryDate)) : text.payday(weekday),
        reason:
          occasion === "holiday"
            ? text.holidayPlan(describeUnits(localization, units))
            : text.paydayPlan(describeUnits(localization, units)),
        page: "/production/next-nights",
        item: productionDate,
      };
    }
    case "awaited-purchases": {
      const { purchases } = attention;
      const items = purchases.flat();
      const [first, ...others] = items;
      const coverage = first && others.length === 0 ? stockCoverage(first.needWithout) : null;
      return {
        fact:
          purchases.length === 1 && items.length <= MOST_ITEMS_IN_SENTENCE
            ? text.onTheWay(packsInSentence(localization, items))
            : text.purchasesOnTheWay(purchases.length),
        reason: coverage ? text.withoutIt(coverage.lastingDays, coverage.neededDays) : text.withoutItForTheWeek,
        page: "/inventory",
      };
    }
  }
}
