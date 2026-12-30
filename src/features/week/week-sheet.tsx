import { cn } from "cn";
import { useLocalization } from "@/i18n/localization-provider";
import { DayFlags, DayScale, longestBatchesIn, PlannedField, type WeekViewProps } from "./week-rows";

const nameCell = "sticky left-0 z-1 bg-white pl-8 text-left";
const runCell = "bg-yolk pr-6 pl-4 text-right";

export function WeekSheet({
  rows,
  productionDate,
  runDeliveries,
  plannedDeliveries,
  onPlan,
  onSelect,
}: WeekViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.week;
  const longest = longestBatchesIn(rows);
  const bakeDates = [...new Set(plannedDeliveries.map((delivery) => delivery.productionDate))];
  const startsBake = (index: number) =>
    plannedDeliveries[index]?.productionDate !== plannedDeliveries[index - 1]?.productionDate;
  const dayCell = (index: number) => cn("text-right", startsBake(index) ? "pl-6" : "pl-2");
  const unitsOn = (index: number) =>
    rows.reduce((total, { planned }) => total + (planned[index]?.units ?? 0), 0);

  return (
    <div className="mt-4 overflow-x-auto">
      <table
        aria-label={text.tableLabel}
        className="w-full max-w-400 min-w-290 table-fixed border-separate border-spacing-0"
      >
        <colgroup>
          <col className="w-56" />
          <col className="w-44" />
          {plannedDeliveries.map(({ deliveryDate }) => (
            <col key={deliveryDate} />
          ))}
          <col className="w-32" />
        </colgroup>
        <thead className="text-note">
          <tr className="h-10 align-bottom text-ink-soft">
            <td className={nameCell} />
            <th scope="col" className={`${runCell} font-normal text-ink-on-yolk`}>
              <span className="block pb-[5px]">{text.bake(format.weekdayAndDate(productionDate))}</span>
            </th>
            {bakeDates.map((bakeDate) => (
              <th
                key={bakeDate}
                scope="colgroup"
                colSpan={plannedDeliveries.filter((delivery) => delivery.productionDate === bakeDate).length}
                className="pl-6 text-right font-normal"
              >
                <span className="block border-b border-line pb-1">
                  {text.bake(format.weekdayAndDate(bakeDate))}
                </span>
              </th>
            ))}
            <td />
          </tr>
          <tr className="h-14 align-top *:pt-1">
            <th scope="col" className={`${nameCell} font-semibold`}>
              {text.product}
            </th>
            <th scope="col" className={`${runCell} font-semibold`}>
              {text.delivery(format.list(runDeliveries.map(format.weekdayAndDate)))}
            </th>
            {plannedDeliveries.map(({ deliveryDate }, index) => (
              <th key={deliveryDate} scope="col" className={cn(dayCell(index), "font-semibold")}>
                <span className="block">{format.weekday(deliveryDate)}</span>
                <span className="block font-normal text-ink-soft">
                  {format.shortDate(deliveryDate)} <DayFlags date={deliveryDate} />
                </span>
              </th>
            ))}
            <th scope="col" className="pr-8 text-right font-semibold">
              {text.total}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ product, runUnits, runBatches, planned, totalUnits }) => (
            <tr key={product.id} className="h-17 align-top *:pt-2">
              <th scope="row" className={`${nameCell} text-product leading-8 font-semibold`}>
                {product.name}
              </th>
              <td className={runCell}>
                <span className="mb-1.5 block text-title-compact font-bold font-stretch-75%">
                  {format.units(runUnits)}
                </span>
                <DayScale batches={runBatches} longest={longest} />
              </td>
              {planned.map((cell, index) => (
                <td key={cell.deliveryDate} className={dayCell(index)}>
                  <PlannedField
                    product={product}
                    cell={cell}
                    onPlan={onPlan}
                    onSelect={onSelect}
                    className="mb-1.5 w-full"
                  />
                  <DayScale batches={cell.batches} longest={longest} />
                </td>
              ))}
              <td className="pr-8 text-right leading-8 text-ink-soft">{format.units(totalUnits)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-15 *:border-t-2 *:border-ink">
            <th scope="row" className={`${nameCell} text-product font-normal`}>
              {text.unitsPerDay}
            </th>
            <td className={`${runCell} text-title-compact font-bold font-stretch-75%`}>
              {format.units(rows.reduce((total, { runUnits }) => total + runUnits, 0))}
            </td>
            {plannedDeliveries.map(({ deliveryDate }, index) => (
              <td key={deliveryDate} className={dayCell(index)}>
                <span className="pr-1.5 font-semibold">{format.units(unitsOn(index))}</span>
              </td>
            ))}
            <td className="pr-8 text-right font-semibold">
              {format.units(rows.reduce((total, { totalUnits }) => total + totalUnits, 0))}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
