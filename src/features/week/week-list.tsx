import { Disclosure } from "@/components/disclosure";
import { BatchMarks } from "@/components/marks";
import { Panel } from "@/components/panel";
import type { IsoDate } from "@/domain/calendar";
import { totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DayFlag } from "./day-flag";
import { PastSales } from "./past-sales";
import { PlannedField } from "./planned-field";
import type { WeekViewProps } from "./week-view";

export function WeekList({ productionDate, runDeliveries, runQuantities, days, onPlan }: WeekViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.week;
  const bake = (date: IsoDate) => `${text.bakeOf} ${format.weekdayAndDate(date)}`;
  return (
    <>
      <p className="mb-3 px-4 text-soft">{text.phoneInstruction}</p>
      <Panel aria-label={text.tableLabel}>
        <Disclosure
          title={format.list(runDeliveries.map(format.weekdayAndDate))}
          figure={format.units(totalUnits(runQuantities))}
          detail={bake(productionDate)}
        >
          <ul>
            {runQuantities.map(({ product, units, batches }) => (
              <li
                key={product.id}
                className="flex min-h-14 items-center justify-between gap-3 border-t border-line-soft px-4 py-2.5"
              >
                {product.name}
                <span className="grid justify-items-end gap-1.5">
                  <b>{format.units(units)}</b>
                  <BatchMarks batches={batches} />
                </span>
              </li>
            ))}
          </ul>
        </Disclosure>
        {days.map(({ deliveryDate, productionDate: bakeDate, cells }) => (
          <Disclosure
            key={deliveryDate}
            title={
              <>
                {format.weekdayAndDate(deliveryDate)}
                <small className="text-note font-normal">
                  <DayFlag date={deliveryDate} />
                </small>
              </>
            }
            figure={format.units(totalUnits(cells))}
            detail={bake(bakeDate)}
          >
            <ul>
              {cells.map((cell) => (
                <li key={cell.productId} className="border-t border-line-soft px-4 pt-2.5 pb-3">
                  <PlannedField cell={cell} look="box" onPlan={onPlan} />
                  <PastSales cell={cell} className="mt-2 flex justify-between text-left" />
                </li>
              ))}
            </ul>
          </Disclosure>
        ))}
      </Panel>
    </>
  );
}
