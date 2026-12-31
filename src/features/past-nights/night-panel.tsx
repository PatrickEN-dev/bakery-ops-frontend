import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { coveredDeliveries } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { ReportedDelivery } from "@/domain/history";
import { salesOfNight, type PastNight } from "@/domain/past-night";
import { catalogOfNight } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { describeLosses, describePath, describeStops, describeWhoGotLess } from "./describe-night";
import { FactList } from "./fact-list";
import { NightRacks } from "./night-racks";
import { NightRecords } from "./night-records";

type NightPanelProps = { night: PastNight; catalog: Catalog; history: ReportedDelivery[] };

export function NightPanel({ night, catalog: currentCatalog, history }: NightPanelProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.pastNights;
  const { productionDate } = night.run;
  const catalog = catalogOfNight(night.run, currentCatalog);
  const deliveryDays = coveredDeliveries(productionDate).map((date) => messages.onDay(format.weekdayInSentence(date)));
  const sales = salesOfNight(history, night.run);
  const sections = [
    { title: text.gotLess, facts: describeWhoGotLess(localization, night, catalog) },
    { title: text.lossesByCause, facts: describeLosses(localization, night, catalog) },
    { title: messages.shopFloor.stop.list, facts: describeStops(localization, night) },
  ].filter(({ facts }) => facts.length > 0);

  return (
    <SidePanel
      title={messages.ingredientLots.night(
        format.weekdayInSentence(productionDate),
        format.dayAndMonth(productionDate),
      )}
      description={messages.nextNights.deliveredOn(format.list(deliveryDays))}
    >
      <PanelBody>
        <FactList facts={describePath(localization, night, catalog, sales)} />
        {sales.withoutAnswer > 0 && (
          <p className="mt-2 text-note text-soft">
            {text.withoutAnswer(sales.withoutAnswer, messages.customers(sales.withoutAnswer))}
          </p>
        )}
        {sections.map(({ title, facts }) => (
          <section key={title}>
            <h3 className="mt-5 mb-2 font-semibold">{title}</h3>
            <FactList facts={facts} />
          </section>
        ))}
        <div className="mt-5 grid gap-1.5">
          <NightRacks night={night} products={catalog.products} />
          <NightRecords night={night} />
        </div>
        <GuardedLink
          href={`/${language}/production/delivery-notes?night=${productionDate}`}
          className={`${buttonStyles.secondary} mt-5 w-full`}
        >
          {text.seeNotes}
        </GuardedLink>
      </PanelBody>
    </SidePanel>
  );
}
