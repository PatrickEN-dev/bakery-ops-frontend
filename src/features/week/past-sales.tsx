import { useLocalization } from "@/i18n/localization-provider";
import type { PlannedCell } from "./week-view";

export function PastSales({ cell, className }: { cell: PlannedCell; className: string }) {
  const { messages, format } = useLocalization();
  return (
    <dl className={className}>
      {cell.occurrences.map(({ deliveryDate, units }) => (
        <div key={deliveryDate}>
          <dt className="text-tab text-soft sheet:text-note">{format.shortDate(deliveryDate)}</dt>
          <dd>{format.units(units)}</dd>
        </div>
      ))}
      <div className="border-l border-line pl-3 sheet:pl-6">
        <dt className="text-tab text-soft sheet:text-note">{messages.week.averageLabel}</dt>
        <dd className="font-semibold">{format.units(cell.suggestedUnits)}</dd>
      </div>
    </dl>
  );
}
