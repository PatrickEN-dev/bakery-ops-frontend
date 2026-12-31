import type { NightDates } from "@/domain/production-run";
import type { Localization } from "./localization";

export function describeNightPeriod(
  { messages, format }: Localization,
  { productionDate, deliveryDates }: NightDates,
): string {
  const deliveryDays = deliveryDates.map((date) => messages.onDay(format.weekdayInSentence(date)));
  return messages.nightPeriod(
    format.weekdayInSentence(productionDate),
    format.dayAndMonth(productionDate),
    format.list(deliveryDays),
  );
}
