import type { BakeNight } from "@/domain/bake-nights";
import { coveredDeliveries } from "@/domain/calendar";
import { findById, isRegular, type Customer } from "@/domain/catalog";
import { regularSales, type ReportedDelivery } from "@/domain/history";
import {
  quantitiesBeyond,
  summarizeRunLosses,
  totalUnits,
  type CustomerQuantity,
  type ProductionRun,
  type ProductQuantity,
} from "@/domain/production-run";
import { missingToPick, type Forecast } from "@/domain/purchasing";
import { compareWithUsual } from "@/domain/usual-orders";
import { describeShortNight } from "@/i18n/describe-purchase";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";

type NightInput = {
  forecast: Forecast;
  customers: readonly Customer[];
  history: readonly ReportedDelivery[];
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
    const { difference } = compareWithUsual(regularOrders, products, regularSales(history), deliveryDates);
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
        title: describeShortNight(localization, missing, run.productionDate),
        note: text.stockIsShort(describe(run.orders)),
      };
    }
    case "picked":
      return { title: text.inProduction(describe(run.orders)), note: describeOrders() };
    case "produced":
      return { title: text.ready(totalUnits(run.produced), describe(run.produced)), note: describeMade(run.produced) };
    case "dispatched": {
      const { losses = [] } = run;
      const { lostUnits, lossCents } = summarizeRunLosses(run.produced, run.dispatched, losses);
      const lost = describe([...losses, ...quantitiesBeyond(run.produced, run.dispatched)]);
      const describeOutcome = losses.length > 0 ? text.lost : text.stayed;
      const outcome =
        lostUnits > 0 ? describeOutcome(lostUnits, lost, format.price(lossCents)) : messages.production.allShipped;
      const nothing = totalUnits([...run.produced, ...losses]) === 0 && messages.production.nothingMade;
      const next =
        nextNight &&
        text.nextNight(
          format.weekdayInSentence(nextNight.productionDate),
          describe([...nextNight.regular, ...nextNight.booked]),
        );
      return {
        title: text.shipped(
          totalUnits(run.dispatched),
          describe(run.dispatched),
          messages.customers(buyersOf(run.dispatched).length),
        ),
        note: [nothing || outcome, next].filter(Boolean).join(" "),
      };
    }
  }
}
