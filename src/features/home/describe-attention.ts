import { DAYS_PER_WEEK } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { totalUnits } from "@/domain/production-run";
import { isOnlyForSpecialOrders, neededDays, shelfDays } from "@/domain/purchasing";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { describeShortNight, describeSuggestedPurchases } from "@/i18n/describe-purchase";
import { describeUnusedLot } from "@/i18n/describe-unused-lot";
import type { Localization } from "@/i18n/localization";
import { wordsOfCatalog, type AttentionItem, type AttentionRow } from "./attention-row";
import { describeDelivered } from "./describe-delivered";
import { describeFloor } from "./describe-floor";

export function describeAttention(
  localization: Localization,
  attention: AttentionItem,
  catalog: Catalog,
  deliveryDays: string,
): AttentionRow {
  const { messages, format } = localization;
  const text = messages.home;
  const { oven, attention: ovenText, ovenNight, loss: lossText, nightRecords } = messages.shopFloor;
  const { purchase: purchaseText, upkeep: upkeepText, margin: marginText } = messages.nightWatch;
  const { nameOfCustomer, shortNamesOf, nameOfProduct, sentenceOf, describe } = wordsOfCatalog(localization, catalog);

  switch (attention.kind) {
    case "stopped":
    case "route-late":
    case "nothing-written":
    case "dough-late":
    case "not-seen-leaving":
    case "carts-held":
    case "rooms":
    case "packing":
    case "cold-room-unread":
      return describeFloor(localization, attention);
    case "short-delivery":
    case "above-recipe":
    case "returned-with-defect":
    case "high-leftovers":
    case "no-answer":
      return describeDelivered(localization, attention, catalog);
    case "missing-carts":
      return {
        fact: ovenNight.missingCarts(attention.missing),
        reason: ovenNight.cartsInUse(attention.used, attention.used - attention.missing),
        page: "/production/oven",
        isUrgent: true,
      };
    case "blocked-bread": {
      const { loss, lot } = attention;
      return {
        fact: nightRecords.blocked.fact(lot, describe([loss])),
        reason: nightRecords.blocked.reason(nameOfProduct(loss.productId), lossText.causes[loss.cause]),
        page: "/production",
        item: `blocked-${loss.id}`,
        isUrgent: true,
      };
    }
    case "full-oven": {
      const { nights, isTonight } = attention;
      const [first, ...others] = nights;
      const weekdays = nights.map(({ productionDate }) => format.weekdayInSentence(productionDate));
      if (!first || others.length > 0) {
        return {
          fact: ovenText.nightsDoNotFit(nights.length),
          reason: sentenceOf(weekdays),
          page: "/production/next-nights",
          isUrgent: isTonight,
        };
      }
      const night = messages.nightOf(format.weekdayInSentence(first.productionDate));
      return {
        fact: ovenText.nightDoesNotFit(night, format.duration(first.missingMinutes)),
        reason: oven.fewerOrStart,
        page: isTonight ? "/production/oven" : "/production/next-nights",
        item: isTonight ? undefined : first.productionDate,
        isUrgent: isTonight,
      };
    }
    case "overdue-purchase": {
      const { purchases } = attention;
      const [first, ...others] = purchases;
      const ingredientIds = purchases.flatMap(({ items }) => items.map(({ ingredientId }) => ingredientId));
      const names = [...new Set(ingredientIds)].map((id) => findById(catalog.ingredients, id).name.toLowerCase());
      if (!first || others.length > 0) {
        return {
          fact: purchaseText.severalLate(purchases.length),
          reason: sentenceOf(names),
          page: "/inventory",
          isUrgent: true,
        };
      }
      return {
        fact: purchaseText.late(format.list(names)),
        reason: `${messages.inventory.wasDue(messages.onDay(format.fullDate(first.expectedOn)))}.`,
        page: "/inventory",
        item: `receive-${first.id}`,
        isUrgent: true,
      };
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
    case "unused-stock": {
      const { needs } = attention;
      const [need, ...others] = needs;
      const lots = messages.ingredientLots;
      const [unused] = need?.unused ?? [];
      if (!need || !unused || others.length > 0) {
        return {
          fact: lots.manyExpiring(needs.length, needs.filter((one) => one.unused[0]?.isExpired).length),
          reason: sentenceOf(needs.map(({ ingredient }) => ingredient.name)),
          page: "/inventory",
        };
      }
      const { ingredient } = need;
      return {
        fact: lots.ofIngredient(ingredient.name, describeUnusedLot(localization, unused)),
        reason: lots.isWorth(format.wholePrice(ingredientCostCents(ingredient, unused.grams))),
        page: "/inventory",
        item: ingredient.id,
      };
    }
    case "unusual-orders": {
      const { orders, holiday } = attention;
      const [first, ...others] = orders;
      if (!first || others.length > 0) {
        return {
          fact: text.manyUnusual(orders.length),
          reason: holiday
            ? text.becauseOfHoliday(format.weekday(holiday))
            : shortNamesOf(orders.map(({ customerId }) => customerId)),
          page: "/orders",
        };
      }
      const { customerId, quantities, usualUnits, difference } = first;
      const name = nameOfCustomer(customerId);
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
    case "overdue-upkeep": {
      const { overdue } = attention;
      const [first, ...others] = overdue;
      if (!first || others.length > 0) {
        const tasks = overdue.map(({ upkeep }) => upkeepText.task(upkeep.task));
        return { fact: upkeepText.severalLate(overdue.length), reason: sentenceOf(tasks), page: "/production/oven" };
      }
      const { upkeep, dueOn } = first;
      return {
        fact: upkeepText.late(upkeep.task),
        reason: dueOn ? upkeepText.wasDue(format.dateInSentence(dueOn)) : upkeepText.neverDone,
        page: "/production/oven",
        item: `upkeep-${upkeep.task}`,
      };
    }
    case "sold-at-a-loss": {
      const [first, ...others] = attention.products;
      if (!first || others.length > 0) {
        return {
          fact: marginText.severalLoseMoney(attention.products.length),
          reason: sentenceOf(attention.products.map(({ product }) => product.name)),
          page: "/products",
        };
      }
      const { product, unitCostCents } = first;
      return {
        fact: messages.products.losesMoney(product.name),
        reason: marginText.costAndPrice(format.price(unitCostCents), format.price(product.salePriceCents)),
        page: "/products",
        item: product.id,
      };
    }
    case "smaller-margin": {
      const [first, ...others] = attention.products;
      const page = "/results?topic=margin&days=7";
      if (!first || others.length > 0) {
        return {
          fact: marginText.severalFell(attention.products.length),
          reason: sentenceOf(attention.products.map(({ product }) => product.name)),
          page,
        };
      }
      return {
        fact: marginText.fell(first.product.name, format.wholePercent(first.rate)),
        reason: marginText.was(format.wholePercent(first.rateBefore), DAYS_PER_WEEK),
        page,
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
