import type { findAttention } from "@/domain/attention";
import { findById, type Catalog } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { totalUnits, type ProductQuantity } from "@/domain/production-run";
import { isOnlyForSpecialOrders, neededDays, shelfDays } from "@/domain/purchasing";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { describeShortNight, describeSuggestedPurchases } from "@/i18n/describe-purchase";
import { describeQuantities } from "@/i18n/describe-quantities";
import { describeAboveRecipe } from "@/i18n/describe-recipe-difference";
import { describeRoute } from "@/i18n/describe-route";
import { describeUnusedLot } from "@/i18n/describe-unused-lot";
import type { Localization } from "@/i18n/localization";

type AttentionItem = ReturnType<typeof findAttention>[number];

type AttentionRow = {
  fact: string;
  reason: string;
  page: "/orders" | "/production" | "/production/oven" | "/inventory" | "/production/next-nights";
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
  const { oven, stop: stopText, attention: ovenText, ovenNight, loss: lossText, nightRecords } = messages.shopFloor;
  const describe = (quantities: readonly ProductQuantity[]) =>
    describeQuantities(localization, quantities, catalog.products);
  const customerName = (id: string) => findById(catalog.customers, id).name;
  const shortNames = (customers: readonly { customerId: string }[]) =>
    text.names(format.list(customers.map(({ customerId }) => findById(catalog.customers, customerId).shortName)));

  switch (attention.kind) {
    case "oven-stopped": {
      const { startedAt, cause } = attention.stop;
      return {
        fact: ovenText.ovenStopped(format.timeOf(startedAt), stopText.causes[cause]),
        reason: ovenText.see,
        page: "/production/oven",
        isUrgent: true,
      };
    }
    case "route-late": {
      const { route, routes, minutes, cart, stoppedMinutes } = attention;
      const stopped = stoppedMinutes > 0 ? stopText.total(format.duration(stoppedMinutes)) : ovenText.see;
      return {
        fact: oven.routeLate(describeRoute(localization, route, routes), format.duration(minutes)),
        reason: cart ? `${ovenNight.cartLate(oven.cart(cart.number), format.duration(cart.minutes))}.` : stopped,
        page: "/production/oven",
        isUrgent: true,
      };
    }
    case "cold-room": {
      const { celsius, at } = attention.reading;
      return {
        fact: ovenNight.coldRoom.last(format.celsius(celsius), format.timeOf(at)),
        reason: ovenNight.coldRoom.advice,
        page: "/production/oven",
        item: "cold-room",
        isUrgent: true,
      };
    }
    case "missing-carts":
      return {
        fact: ovenNight.missingCarts(attention.missing),
        reason: ovenNight.cartsInUse(attention.used, attention.used - attention.missing),
        page: "/production/oven",
        isUrgent: true,
      };
    case "carts-held": {
      const { carts } = attention;
      const [first, ...others] = carts;
      const link = { page: "/production/oven", isUrgent: true } as const;
      if (!first || others.length > 0) {
        const names = carts.map(({ cartNumber }) => oven.cart(cartNumber));
        return { fact: ovenText.cartsHeld(carts.length), reason: text.names(format.list(names)), ...link };
      }
      const { cartNumber, reading } = first;
      return {
        fact: ovenText.cartHeld(oven.cart(cartNumber), format.celsius(reading.celsius)),
        reason: oven.refused[reading.step].advice,
        item: `cart-${cartNumber}`,
        ...link,
      };
    }
    case "blocked-bread": {
      const { loss, lot } = attention;
      const { name } = findById(catalog.products, loss.productId);
      return {
        fact: nightRecords.blocked.fact(lot, describe([loss])),
        reason: nightRecords.blocked.reason(name, lossText.causes[loss.cause]),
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
          reason: text.names(format.list(weekdays)),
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
    case "unused-stock": {
      const { needs } = attention;
      const [need, ...others] = needs;
      const lots = messages.ingredientLots;
      const [unused] = need?.unused ?? [];
      if (!need || !unused || others.length > 0) {
        return {
          fact: lots.manyExpiring(needs.length, needs.filter((one) => one.unused[0]?.isExpired).length),
          reason: text.names(format.list(needs.map(({ ingredient }) => ingredient.name))),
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
