import { useState } from "react";
import { BatchMarks } from "@/components/marks";
import { Panel } from "@/components/panel";
import { ProductSheet, totalTextStyle } from "@/components/product-sheet";
import type { IsoDate } from "@/domain/calendar";
import { totalUnits, unitsOf } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DayFlag } from "./day-flag";
import { PlanOrigin } from "./plan-origin";
import { PlannedField } from "./planned-field";
import type { PlannedCell, WeekViewProps } from "./week-view";

export function WeekSheet({
  productionDate,
  runDeliveries,
  runQuantities,
  days,
  onPlan,
}: WeekViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.week;
  const [selected, setSelected] = useState<PlannedCell | null>(null);
  const selectedCell = days
    .find(({ deliveryDate }) => deliveryDate === selected?.deliveryDate)
    ?.cells.find(({ productId }) => productId === selected?.productId);
  const bakeDates = [...new Set(days.map((day) => day.productionDate))];
  const columnCount = runQuantities.length + 2;
  const figure = totalTextStyle(runQuantities);
  const bake = (date: IsoDate) => (
    <>
      {text.bakeOf} <b className="font-medium text-ink">{format.weekdayAndDate(date)}</b>
    </>
  );

  return (
    <Panel>
      <ProductSheet
        label={text.tableLabel}
        columns={runQuantities.map(({ product }) => ({ product }))}
        totalLabel={text.unitsPerDay}
        summary={
          <>
            <tr className="section-row">
              <th scope="rowgroup" colSpan={columnCount}>
                {bake(productionDate)}
              </th>
            </tr>
            <tr className="*:pb-2.5 *:align-top">
              <th scope="row" className="leading-4.5 font-medium">
                {runDeliveries.map((date) => (
                  <span key={date} className="block pt-1.5">
                    {format.weekday(date)}
                    <small className="block text-note font-normal text-soft">{format.shortDate(date)}</small>
                  </span>
                ))}
              </th>
              {runQuantities.map(({ product, units, batches }) => (
                <td key={product.id}>
                  <span className={figure}>{format.units(units)}</span>
                  <BatchMarks batches={batches} className="mt-0.5 justify-end" />
                </td>
              ))}
              <td className={figure}>{format.units(totalUnits(runQuantities))}</td>
            </tr>
          </>
        }
      >
        {bakeDates.map((bakeDate) => (
          <tbody key={bakeDate}>
            <tr className="section-row">
              <th scope="rowgroup" colSpan={columnCount}>
                {bake(bakeDate)}
              </th>
            </tr>
            {days
              .filter((day) => day.productionDate === bakeDate)
              .map(({ deliveryDate, cells }) => (
                <tr key={deliveryDate} className="entry-row *:h-13">
                  <th scope="row" className="leading-4.5">
                    {format.weekday(deliveryDate)}
                    <small className="block text-note font-normal text-soft">
                      {format.shortDate(deliveryDate)}
                      <DayFlag date={deliveryDate} />
                    </small>
                  </th>
                  {cells.map((cell) => (
                    <td key={cell.productId}>
                      <PlannedField cell={cell} look="tallCell" onPlan={onPlan} onSelect={setSelected} />
                    </td>
                  ))}
                  <td className="text-soft">{format.units(totalUnits(cells))}</td>
                </tr>
              ))}
          </tbody>
        ))}
        <tfoot>
          <tr className="*:h-11 *:border-t *:border-line *:bg-tint *:font-semibold">
            <th scope="row">{text.total}</th>
            {runQuantities.map(({ product, units }) => (
              <td key={product.id}>
                {format.units(units + unitsOf(days.flatMap(({ cells }) => cells), product.id))}
              </td>
            ))}
            <td>{format.units(totalUnits([...runQuantities, ...days.flatMap(({ cells }) => cells)]))}</td>
          </tr>
        </tfoot>
      </ProductSheet>
      <PlanOrigin cell={selectedCell} />
    </Panel>
  );
}
