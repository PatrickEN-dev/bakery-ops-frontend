import { Fragment, useId, type ReactNode } from "react";
import { cn } from "@/components/cn";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Product } from "@/domain/catalog";
import type { DeliveryNote } from "@/domain/delivery-note";
import type { Departure } from "@/domain/night-floor";
import { bestBefore, type Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";

type CustomerNoteProps = {
  name: string;
  address?: string;
  stop: number | null;
  departure: Departure | null;
  lines: DeliveryNote["lines"];
  products: Product[];
  productionDate: IsoDate;
  plant: Plant;
};

const cell =
  "px-1.5 py-2 align-top font-normal first:pl-2 last:pr-2 sheet:px-3 print:px-3 print:py-0.5 print:first:pl-1 print:last:pr-1";
const onlyOnPaperOrWide = "max-sheet:hidden print:table-cell";

export function CustomerNote({
  name,
  address,
  stop,
  departure,
  lines,
  products,
  productionDate,
  plant,
}: CustomerNoteProps) {
  const { messages, format } = useLocalization();
  const { routes: text, nightRecords } = messages.shopFloor;
  const headingId = useId();
  return (
    <li className="card lands break-inside-avoid overflow-hidden on-white">
      <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 px-4 py-2 sheet:px-5 print:min-h-0 print:px-1 print:py-1">
        <h3 id={headingId} className="text-section font-semibold wrap-anywhere">
          {name}
        </h3>
        {stop !== null && <span className="font-medium">{text.stop(stop)}</span>}
        {address && <p className="w-full text-soft">{address}</p>}
      </div>
      <table aria-labelledby={headingId} className="item-table w-full table-fixed px-2 pb-1 sheet:px-2 print:px-0">
        <thead className="text-left text-note text-soft">
          <tr>
            <th scope="col" className={cn(cell, "w-2/5 sheet:w-1/3 print:w-1/3")}>
              {messages.results.product}
            </th>
            <th scope="col" className={cn(cell, "w-20 text-right sheet:w-24 print:w-24")}>
              {messages.results.units}
            </th>
            <th scope="col" className={cell}>
              {text.lot}
            </th>
            <th scope="col" className={cn(cell, "w-30 text-right", onlyOnPaperOrWide)}>
              {text.bestBefore}
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ productId, units, lots }) => {
            const product = findById(products, productId);
            const lastDay = bestBefore(plant, product, productionDate);
            const isOfThisYear = lastDay.slice(0, 4) === productionDate.slice(0, 4);
            return (
              <tr key={productId}>
                <th scope="row" className={cn(cell, "text-left font-medium")}>
                  {product.name}
                </th>
                <td className={cn(cell, "text-right font-semibold")}>{format.units(units)}</td>
                <td className={cn(cell, "text-soft max-sheet:rounded-e-control print:rounded-none")}>
                  {lots.map(({ lot }, index) => (
                    <Fragment key={lot}>
                      {index > 0 && ", "}
                      <span className="whitespace-nowrap">{lot}</span>
                    </Fragment>
                  ))}
                </td>
                <td className={cn(cell, "text-right", onlyOnPaperOrWide)}>
                  {isOfThisYear ? format.shortDate(lastDay) : format.numericDate(lastDay)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="hidden gap-6 px-4 pt-6 pb-4 text-soft sheet:flex sheet:px-5 print:flex print:px-1 print:pt-8 print:pb-1">
        {stop !== null && (
          <>
            <WrittenLine label={nightRecords.departure.driver}>{departure?.driver}</WrittenLine>
            <WrittenLine label={nightRecords.departure.leftAt} className="flex-[0_0_8.5rem]">
              {departure && format.timeOf(departure.at)}
            </WrittenLine>
          </>
        )}
        <WrittenLine label={text.signature} />
      </div>
    </li>
  );
}

type WrittenLineProps = { label: string; className?: string; children?: ReactNode };

function WrittenLine({ label, className, children }: WrittenLineProps) {
  return (
    <p className={cn("flex min-w-0 flex-1 items-baseline gap-2 whitespace-nowrap", className)}>
      {label}
      <span className="min-w-0 flex-1 truncate border-b border-ink text-ink">{children}</span>
    </p>
  );
}
