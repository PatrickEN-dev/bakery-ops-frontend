import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import type { Catalog } from "@/domain/catalog";
import { lateDepartures, shortDeliveries, type PastNight } from "@/domain/past-night";
import { summarizeRunLosses } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";

type NightListProps = { nights: PastNight[]; catalog: Catalog };

export function NightList({ nights, catalog }: NightListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.pastNights;

  function describeTroubles(night: PastNight): string[] {
    const shortCustomers = shortDeliveries(night.run).length;
    const lateRoutes = lateDepartures(night).length;
    return [
      ...(shortCustomers > 0 ? [text.short(shortCustomers, messages.customers(shortCustomers))] : []),
      ...(lateRoutes > 0 ? [messages.nightHistory.lateRoutes(lateRoutes)] : []),
    ];
  }

  return (
    <div className="@container">
      <p aria-hidden="true" className="mb-1 pr-11.5 text-right text-note text-soft sheet:pr-14.5">
        {text.lost}
      </p>
      <RowList aria-label={text.list}>
        {nights.map((night) => {
          const { productionDate, produced, losses = [], dispatched } = night.run;
          return (
            <li key={productionDate}>
              <ItemRow
                item={productionDate}
                action="see"
                className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_5rem]"
              >
                <span className="font-medium first-letter:uppercase">{format.dateInSentence(productionDate)} </span>
                <span className="text-soft @max-2xl:row-start-2 @max-2xl:text-note">
                  {describeQuantities(localization, [...produced, ...losses], catalog.products)}{" "}
                </span>
                <span className="flex flex-wrap gap-1 empty:hidden @max-2xl:row-start-3 @max-2xl:mt-1">
                  {describeTroubles(night).map((trouble) => (
                    <span key={trouble} className="rounded-field bg-item-on-white px-1.5 py-0.5 text-note">
                      {trouble}{" "}
                    </span>
                  ))}
                </span>
                <span className="text-right text-figure font-semibold whitespace-nowrap @max-2xl:col-start-2 @max-2xl:row-span-3 @max-2xl:row-start-1 @2xl:col-start-4">
                  <span className="sr-only">{text.lost} </span>
                  {format.wholePrice(summarizeRunLosses(produced, dispatched, losses).lossCents)}
                </span>
              </ItemRow>
            </li>
          );
        })}
      </RowList>
    </div>
  );
}
