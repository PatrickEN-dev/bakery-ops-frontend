import { cn } from "@/components/cn";
import { addDays, type IsoDate } from "@/domain/calendar";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import type { IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

type NeedLinesProps = { need: IngredientNeed; productionDate: IsoDate };

export function NeedLines({ need, productionDate }: NeedLinesProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const isShort = need.packsToBuy > 0;
  const kilograms = (grams: number) => messages.kilograms(format.kilograms(grams));
  const lines = [
    { label: text.onTheWay, grams: need.orderedGrams },
    {
      label: text.period(format.dayAndMonth(addDays(productionDate, PLANNED_DELIVERY_DAYS))),
      grams: need.pendingGrams - need.bookedGrams,
    },
    { label: text.specialOrders, grams: need.bookedGrams },
    { label: text.reserve, grams: need.minimumGrams },
  ].filter(({ grams }) => grams > 0);
  return (
    <dl className="item-cards mt-4 mb-5 *:px-3.5">
      {lines.map(({ label, grams }) => (
        <div key={label} className="flex min-h-12 items-center justify-between gap-4 py-1.5">
          <dt className="text-soft">{label}</dt>
          <dd className="font-medium whitespace-nowrap">{kilograms(grams)}</dd>
        </div>
      ))}
      <div className={cn("flex min-h-12 items-center justify-between gap-4 font-semibold", isShort && "text-alert")}>
        <dt>{isShort ? text.missing : text.spare}</dt>
        <dd className="whitespace-nowrap">{kilograms(isShort ? need.missingGrams : need.spareGrams)}</dd>
      </div>
    </dl>
  );
}
