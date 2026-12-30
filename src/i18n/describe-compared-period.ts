import { isHoliday } from "@/domain/calendar";
import { datesIn, periodBefore, type Period } from "@/domain/history";
import type { Localization } from "./localization";

export function describeComparedPeriod({ messages, format }: Localization, period: Period): string {
  const dates = datesIn(period);
  const [firstDate = period.lastDate] = dates;
  const holidays = [...datesIn(periodBefore(period)), ...dates].filter(isHoliday);
  const compared = messages.comparedPeriod(format.dateRange(firstDate, period.lastDate), period.days);
  return holidays.length === 0
    ? compared
    : messages.withHolidays(compared, holidays.length, format.list(holidays.map(format.dayAndMonth)));
}
