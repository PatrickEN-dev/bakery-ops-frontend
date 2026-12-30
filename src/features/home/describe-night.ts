import type { BakeNight } from "@/domain/bake-nights";
import { coveredDeliveries } from "@/domain/calendar";
import type { DeliveryRecord } from "@/domain/history";
import { summarizeRunLosses, totalUnits, unbakedUnits, type ProductionRun } from "@/domain/production-run";
import { missingToPick, type Forecast } from "@/domain/purchasing";
import { trendBetween } from "@/domain/sales";
import { usualUnits } from "@/domain/usual-orders";
import { ingredientsInSentence } from "@/i18n/describe-purchase";
import { describeUnits } from "@/i18n/describe-units";
import type { Localization } from "@/i18n/localization";

type NightInput = { forecast: Forecast; history: readonly DeliveryRecord[]; nextNight: BakeNight | undefined };

export function describeNight(localization: Localization, { forecast, history, nextNight }: NightInput) {
  const { messages, format } = localization;
  const text = messages.home;
  const { run } = forecast;
  const customersOf = (lines: readonly { customerId: string; units: number }[]) =>
    messages.customers(new Set(lines.filter(({ units }) => units > 0).map(({ customerId }) => customerId)).size);
  const orderedUnits = totalUnits(run.orders);

  const describeOrders = () => {
    const customers = customersOf(run.orders);
    const deliveryDates = coveredDeliveries(run.productionDate);
    const difference = trendBetween(usualUnits(history, deliveryDates) ?? 0, orderedUnits);
    if (!difference) return text.forCustomers(customers);
    const days = format.list(deliveryDates.map(format.weekdayInSentence));
    return text.againstUsual(customers, difference.direction, format.wholePercent(Math.abs(difference.rate)), days);
  };

  const describeBaked = (produced: Extract<ProductionRun, { stage: "produced" }>["produced"]) => {
    const missing = unbakedUnits(run.orders, produced);
    if (missing > 0) return text.missingForOrders(missing, describeUnits(localization, missing));
    const extra = totalUnits(produced) - orderedUnits;
    return extra > 0 ? text.moreThanOrdered(format.units(extra)) : text.asOrdered;
  };

  switch (run.stage) {
    case "open": {
      const missing = missingToPick(forecast);
      if (missing.length === 0)
        return { title: text.toBake(describeUnits(localization, orderedUnits)), note: describeOrders() };
      return {
        title: messages.cannotStart(
          missing.length,
          ingredientsInSentence(localization, missing),
          format.weekdayInSentence(run.productionDate),
        ),
        note: text.stockIsShort(describeUnits(localization, orderedUnits)),
      };
    }
    case "picked":
      return { title: text.inProduction(describeUnits(localization, orderedUnits)), note: describeOrders() };
    case "produced": {
      const units = totalUnits(run.produced);
      return { title: text.baked(units, describeUnits(localization, units)), note: describeBaked(run.produced) };
    }
    case "dispatched": {
      const units = totalUnits(run.dispatched);
      const { lostUnits, lossCents } = summarizeRunLosses(run.produced, run.dispatched);
      const outcome =
        lostUnits > 0
          ? text.stayed(lostUnits, describeUnits(localization, lostUnits), format.price(lossCents))
          : messages.production.allShipped;
      const next =
        nextNight &&
        text.nextNight(
          format.weekdayInSentence(nextNight.productionDate),
          describeUnits(localization, nextNight.units),
        );
      return {
        title: text.shipped(units, describeUnits(localization, units), customersOf(run.dispatched)),
        note: [outcome, next].filter(Boolean).join(" "),
      };
    }
  }
}
