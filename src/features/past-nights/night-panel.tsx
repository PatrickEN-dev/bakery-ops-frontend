import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { ReportedDelivery } from "@/domain/history";
import { salesOfNight, type PastNight } from "@/domain/past-night";
import { catalogOfNight } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import {
  describeBlockedBread,
  describeDoughs,
  describeLateOrders,
  describePath,
  describeStops,
  describeWhoGotLess,
} from "./describe-night";
import { FactList, type Fact } from "./fact-list";
import { FoldedSection } from "./folded-section";
import { NightLosses } from "./night-losses";
import { NightRacks } from "./night-racks";
import { NightRecords } from "./night-records";
import { NightRooms } from "./night-rooms";

type NightPanelProps = {
  night: PastNight;
  catalog: Catalog;
  history: ReportedDelivery[];
  deliveredUntil: IsoDate;
};

export function NightPanel({ night, catalog: currentCatalog, history, deliveredUntil }: NightPanelProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.pastNights;
  const { productionDate, deliveryDates } = night.run;
  const catalog = catalogOfNight(night.run, currentCatalog);
  const { products } = catalog;
  const deliveryDays = deliveryDates.map((date) => messages.onDay(format.weekdayInSentence(date)));
  const sales = salesOfNight(history, night.run);
  const delivered = history.filter(({ deliveryDate }) => deliveryDate <= deliveredUntil);
  const missingAnswers = salesOfNight(delivered, night.run).withoutAnswer;
  const summary = [
    { title: text.gotLess, facts: describeWhoGotLess(localization, night, catalog) },
    { title: messages.nightHistory.blocked.title, facts: describeBlockedBread(localization, night, products) },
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
        {missingAnswers > 0 && (
          <p className="mt-2 text-note text-soft">
            {text.withoutAnswer(missingAnswers, messages.customers(missingAnswers))}
          </p>
        )}
        {summary.map(({ title, facts }) => (
          <section key={title}>
            <h3 className="mt-5 mb-2 font-semibold">{title}</h3>
            <FactList facts={facts} />
          </section>
        ))}
        <div className="mt-5 grid gap-1.5">
          <NightLosses night={night} products={products} />
          <NightRacks night={night} products={products} />
          <FoldedFacts {...describeDoughs(localization, night, products)} />
          <NightRooms night={night} />
          <FoldedFacts {...describeStops(localization, night)} />
          <FoldedFacts {...describeLateOrders(localization, night, currentCatalog)} />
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

function FoldedFacts({ title, facts }: { title: string; facts: Fact[] }) {
  if (facts.length === 0) return null;
  return (
    <FoldedSection title={title}>
      <FactList facts={facts} />
    </FoldedSection>
  );
}
