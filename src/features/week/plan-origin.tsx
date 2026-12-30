import { useLocalization } from "@/i18n/localization-provider";
import { PastSales } from "./past-sales";
import type { PlannedCell } from "./week-view";

export function PlanOrigin({ cell }: { cell: PlannedCell | undefined }) {
  const { messages, format } = useLocalization();
  const text = messages.week;
  return (
    <div
      role="status"
      className="flex min-h-21 flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line px-4 py-3"
    >
      {cell ? (
        <>
          <div className="max-w-110">
            <p className="font-semibold">
              {text.quantityLabel(cell.product.name, format.fullDate(cell.deliveryDate))}
            </p>
            <p className="text-soft">{text.average}</p>
          </div>
          <PastSales cell={cell} className="flex gap-6 text-right" />
        </>
      ) : (
        <p className="max-w-170 text-soft">{text.instruction}</p>
      )}
    </div>
  );
}
