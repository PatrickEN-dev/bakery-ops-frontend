import { Button } from "@/components/ui/button";
import { useLocalization } from "@/i18n/localization-provider";
import type { PlanQuantity, SelectedQuantity, WeekRow } from "./week-rows";

type PlanDetailProps = { rows: WeekRow[]; selected: SelectedQuantity | null; onPlan: PlanQuantity };

export function PlanDetail({ rows, selected, onPlan }: PlanDetailProps) {
  const { messages, format } = useLocalization();
  const text = messages.week;
  const row = rows.find(({ product }) => product.id === selected?.productId);
  const cell = row?.planned.find(({ deliveryDate }) => deliveryDate === selected?.deliveryDate);
  return (
    <div role="status" className="min-h-19 max-w-200 px-8 pt-3 text-ink-soft">
      {row && cell ? (
        <>
          <p className="font-semibold text-ink">
            {text.detailTitle(row.product.name, format.fullDate(cell.deliveryDate))}
          </p>
          <p>
            {text.average(format.units(cell.suggestedUnits))}{" "}
            {cell.occurrences
              .map(({ deliveryDate, units }) => `${format.units(units)} (${format.shortDate(deliveryDate)})`)
              .join(", ")}
            .
          </p>
          {cell.isAdjusted && (
            <p>
              {text.planned(format.units(cell.units))}{" "}
              <Button
                variant="link"
                className="text-ink"
                onClick={() => void onPlan(cell.deliveryDate, row.product.id, null)}
              >
                {text.useAverage}
              </Button>
            </p>
          )}
        </>
      ) : (
        <p>{text.instruction}</p>
      )}
    </div>
  );
}
