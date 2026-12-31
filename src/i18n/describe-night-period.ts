import { coveredDeliveries, type IsoDate } from "@/domain/calendar";
import type { Localization } from "./localization";

export function describeNightPeriod(
  { messages, format }: Localization,
  productionDate: IsoDate,
  deliveryDates: readonly IsoDate[] = coveredDeliveries(productionDate),
): string {
  const deliveryDays = deliveryDates.map((date) => messages.onDay(format.weekdayInSentence(date)));
  return messages.nightPeriod(
    format.weekdayInSentence(productionDate),
    format.dayAndMonth(productionDate),
    format.list(deliveryDays),
  );
}
