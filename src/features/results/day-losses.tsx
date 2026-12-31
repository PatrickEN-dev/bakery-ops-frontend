import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import type { IsoDate } from "@/domain/calendar";
import type { DeliveryRecord } from "@/domain/history";
import { summarizeLosses, type ProductLoss } from "@/domain/losses";
import type { lossesByCause } from "@/domain/night-floor";
import { describeLossCauses } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { NightLink } from "./night-link";

export type DayFacts = { causes: ReturnType<typeof lossesByCause>; madeOn: IsoDate | null };

type DayLossesProps = {
  date: IsoDate;
  records: DeliveryRecord[];
  products: (ProductLoss & { name: string })[];
  facts: DayFacts;
};

export function DayLosses({ date, records, products, facts: { causes, madeOn } }: DayLossesProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.results;
  const lost = products.filter(({ totalLossCents }) => totalLossCents > 0);
  return (
    <SidePanel isModal title={format.fullDate(date)} description={text.dayLossNote}>
      <PanelBody isReadOnly>
        <p className="pb-3 text-total">{format.price(summarizeLosses(records).totalLossCents)}</p>
        <ul className="item-cards *:px-3.5">
          {lost.map(({ productId, name, productionLossCents, salesLossCents, totalLossCents }) => (
            <li key={productId} className="flex min-h-15 items-center justify-between gap-4">
              <span>
                {name}
                <span className="block text-note text-soft">
                  {text.lossPlaces(format.price(productionLossCents), format.price(salesLossCents))}
                </span>
              </span>
              <span className="font-medium whitespace-nowrap">{format.price(totalLossCents)}</span>
            </li>
          ))}
        </ul>
        {causes.length > 0 && (
          <p className="mt-4">{messages.nightScores.whyInTheBakery(describeLossCauses(localization, causes))}</p>
        )}
        <p className="mt-4 text-soft">{text.whereLossesComeFrom}</p>
        {madeOn && <NightLink productionDate={madeOn} className="mt-2" />}
      </PanelBody>
    </SidePanel>
  );
}
