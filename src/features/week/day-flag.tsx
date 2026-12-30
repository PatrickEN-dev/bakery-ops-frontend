import { isHoliday, isPayday, type IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";

export function DayFlag({ date }: { date: IsoDate }) {
  const { week } = useLocalization().messages;
  if (isHoliday(date)) return <strong className="ml-1 text-ink">{week.holiday}</strong>;
  if (isPayday(date)) return <strong className="ml-1 text-ink">{week.payday}</strong>;
  return null;
}
