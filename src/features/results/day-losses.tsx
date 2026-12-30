import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import type { IsoDate } from "@/domain/calendar";
import type { DeliveryRecord } from "@/domain/history";
import { summarizeLosses, type ProductLoss } from "@/domain/losses";
import { useLocalization } from "@/i18n/localization-provider";

type DayLossesProps = { date: IsoDate; records: DeliveryRecord[]; products: (ProductLoss & { name: string })[] };

export function DayLosses({ date, records, products }: DayLossesProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  return (
    <SidePanel isModal title={format.fullDate(date)} description={text.dayLossNote}>
      <PanelBody isReadOnly>
        <p className="border-b border-line-soft pb-3 text-total font-semibold">
          {format.price(summarizeLosses(records).totalLossCents)}
        </p>
        <ul className="divide-y divide-line-soft">
          {products.map(({ productId, name, productionLossCents, salesLossCents, totalLossCents }) => (
            <li key={productId} className="flex min-h-15 items-center justify-between gap-4">
              <span>
                {name}
                {totalLossCents > 0 && (
                  <span className="block text-note text-soft">
                    {text.lossPlaces(format.price(productionLossCents), format.price(salesLossCents))}
                  </span>
                )}
              </span>
              <span className="font-medium whitespace-nowrap">{format.price(totalLossCents)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-soft">{text.whereLossesComeFrom}</p>
      </PanelBody>
    </SidePanel>
  );
}
