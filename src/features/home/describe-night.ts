import type { BakeNight } from "@/domain/bake-nights";
import { coveredDeliveries } from "@/domain/calendar";
import { findById, isRegular, type Customer } from "@/domain/catalog";
import { regularSales, type DeliveryRecord } from "@/domain/history";
import {
  quantitiesBeyond,
  summarizeRunLosses,
  totalUnits,
  type CustomerQuantity,
  type ProductionRun,
  type ProductQuantity,
} from "@/domain/production-run";
import { missingToPick, type Forecast } from "@/domain/purchasing";
import { trendBetween } from "@/domain/sales";
import { usualUnits } from "@/domain/usual-orders";
import { ingredientsInSentence } from "@/i18n/describe-purchase";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";

type NightInput = {
  forecast: Forecast;
  customers: readonly Customer[];
  history: readonly DeliveryRecord[];
  nextNight: BakeNight | undefined;
};

export function describeNight(localization: Localization, { forecast, customers, history, nextNight }: NightInput) {
  const { messages, format } = localization;
  const text = messages.home;
  const { run } = forecast;
  const { products } = forecast.catalog;
  const describe = (quantities: readonly ProductQuantity[]) => describeQuantities(localization, quantities, products);
  const buyersOf = (lines: readonly CustomerQuantity[]) =>
    customers.filter(({ id }) => lines.some(({ customerId, units }) => customerId === id && units > 0));

  const describeOrders = () => {
    const buyers = buyersOf(run.orders);
    const regular = buyers.filter(isRegular);
    const regularOrders = run.orders.filter(({ customerId }) => regular.some(({ id }) => id === customerId));
    const deliveryDates = coveredDeliveries(run.productionDate);
    const difference = trendBetween(usualUnits(regularSales(history), deliveryDates) ?? 0, totalUnits(regularOrders));
    const customerCount = messages.customers(buyers.length);
    const specialCount = buyers.length - regular.length;
    const whose = specialCount > 0 ? text.withSpecialOrders(customerCount, specialCount) : customerCount;
    if (!difference) return text.forCustomers(whose);
    const days = format.list(deliveryDates.map(format.weekdayInSentence));
    return text.againstUsual(whose, difference.direction, format.wholePercent(Math.abs(difference.rate)), days);
  };

  const describeToMake = () => {
    const isAllBaked = run.orders
      .filter(({ units }) => units > 0)
      .every(({ productId }) => ["bread", "pizza"].includes(findById(products, productId).kind));
    return (isAllBaked ? text.toBake : text.toMake)(describe(run.orders));
  };

  const describeMade = (produced: Extract<ProductionRun, { stage: "produced" }>["produced"]) => {
    const missing = quantitiesBeyond(run.orders, produced);
    if (missing.length > 0) return text.missingForOrders(totalUnits(missing), describe(missing));
    const extra = quantitiesBeyond(produced, run.orders);
    return extra.length > 0 ? text.moreThanOrdered(describe(extra)) : text.asOrdered;
  };

  switch (run.stage) {
    case "open": {
      const missing = missingToPick(forecast);
      if (missing.length === 0) return { title: describeToMake(), note: describeOrders() };
      return {
        title: messages.cannotStart(
          missing.length,
          ingredientsInSentence(localization, missing),
          format.weekdayInSentence(run.productionDate),
        ),
        note: text.stockIsShort(describe(run.orders)),
      };
    }
    case "picked":
      return { title: text.inProduction(describe(run.orders)), note: describeOrders() };
    case "produced":
      return { title: text.ready(totalUnits(run.produced), describe(run.produced)), note: describeMade(run.produced) };
    case "dispatched": {
      const { lostUnits, lossCents } = summarizeRunLosses(run.produced, run.dispatched);
      const leftOver = quantitiesBeyond(run.produced, run.dispatched);
      const outcome =
        lostUnits > 0
          ? text.stayed(lostUnits, describe(leftOver), format.price(lossCents))
          : messages.production.allShipped;
      const next =
        nextNight &&
        text.nextNight(
          format.weekdayInSentence(nextNight.productionDate),
          describe(nextNight.deliveries.flatMap(({ quantities }) => quantities)),
        );
      return {
        title: text.shipped(
          totalUnits(run.dispatched),
          describe(run.dispatched),
          messages.customers(buyersOf(run.dispatched).length),
        ),
        note: [outcome, next].filter(Boolean).join(" "),
      };
    }
  }
}
