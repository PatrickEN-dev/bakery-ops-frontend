import type { ReactNode } from "react";
import { cn } from "cn";
import { Chevron } from "@/components/chevron";
import type { IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";
import { DayFlags, DayScale, longestBatchesIn, PlannedField, type WeekViewProps } from "./week-cells";

export function WeekList({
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
  return (
    <div className="mt-4">
      <DayDetails
        isRun
        title={text.delivery(format.list(runDeliveries.map(format.weekdayAndDate)))}
        bakeDate={productionDate}
        units={rows.reduce((total, { runUnits }) => total + runUnits, 0)}
      >
        {rows.map(({ product, runUnits, runBatches }) => (
          <li key={product.id} className="flex h-14 items-center justify-between gap-4">
            <span>{product.name}</span>
            <span className="grid w-32 gap-1 text-right">
              <span className="text-product font-semibold">{format.units(runUnits)}</span>
              <DayScale batches={runBatches} longest={longest} />
            </span>
          </li>
        ))}
      </DayDetails>
      {plannedDeliveries.map(({ deliveryDate, productionDate: bakeDate }, index) => (
        <DayDetails
          key={deliveryDate}
          title={format.weekdayAndDate(deliveryDate)}
          flags={<DayFlags date={deliveryDate} />}
          bakeDate={bakeDate}
          units={rows.reduce((total, { planned }) => total + (planned[index]?.units ?? 0), 0)}
        >
          {rows.map(({ product, planned }) => {
            const cell = planned[index];
            return (
              cell && (
                <li key={product.id} className="flex min-h-18 items-center justify-between gap-4">
                  <span>
                    {product.name}
                    <small className="block text-note text-ink-soft">
                      {cell.occurrences.map(({ units }) => format.units(units)).join(", ")}
                    </small>
                  </span>
                  <span className="grid w-32 gap-1.5">
                    <PlannedField
                      product={product}
                      cell={cell}
                      onPlan={onPlan}
                      onSelect={onSelect}
                      className="w-full"
                    />
                    <DayScale batches={cell.batches} longest={longest} />
                  </span>
                </li>
              )
            );
          })}
        </DayDetails>
      ))}
    </div>
  );
}

type DayDetailsProps = {
  title: string;
  flags?: ReactNode;
  bakeDate: IsoDate;
  units: number;
  isRun?: boolean;
  children: ReactNode;
};

function DayDetails({ title, flags, bakeDate, units, isRun = false, children }: DayDetailsProps) {
  const { messages, format } = useLocalization();
  return (
    <details className="group">
      <summary
        className={cn(
          "sticky top-0 z-1 grid min-h-15 cursor-pointer list-none grid-cols-[1fr_auto_12px] items-center gap-3 px-4 py-2 -outline-offset-4 [&::-webkit-details-marker]:hidden",
          isRun ? "bg-yolk" : "bg-white",
        )}
      >
        <span>
          <span className="block text-product font-semibold">
            {title} <small className="text-note font-normal">{flags}</small>
          </span>
          <small className={cn("text-note", isRun ? "text-ink-on-yolk" : "text-ink-soft")}>
            {messages.week.bake(format.weekdayAndDate(bakeDate))}
          </small>
        </span>
        <span className="text-title-compact font-bold font-stretch-75%">{format.units(units)}</span>
        <Chevron />
      </summary>
      <ul className="px-4 pt-2 pb-4">{children}</ul>
    </details>
  );
}
