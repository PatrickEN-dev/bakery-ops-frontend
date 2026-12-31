import { buttonStyles } from "@/components/button";
import { Panel } from "@/components/panel";
import { Path, type PathPart } from "@/components/path";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { departureOf } from "@/domain/departure";
import { CLEANING_AREAS, type Cleaning } from "@/domain/night-floor";
import type { Route } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { CleaningList } from "./cleaning-list";
import { ClosedSection } from "./closed-section";
import { ReopenButton } from "./reopen-button";
import { RouteDeparture, type DepartureLog } from "./route-departure";

type ClosedNightProps = {
  parts: PathPart[];
  routes: Route[];
  log: DepartureLog;
  cleaning: Cleaning[];
  isReopening: boolean;
  onReopen: () => void;
};

export function ClosedNight({ parts, routes, log, cleaning, isReopening, onReopen }: ClosedNightProps) {
  const { language, messages } = useLocalization();
  const text = messages.production;
  const { nightRecords } = messages.shopFloor;
  const trips = routes.flatMap(({ id }) =>
    log.deliveryDates.map((deliveryDate) => departureOf(log.departures, id, deliveryDate)),
  );
  const gone = trips.filter((departure) => departure !== null);
  return (
    <>
      <Panel className="p-4 sheet:p-6">
        <Path label={text.path} parts={parts} />
      </Panel>
      <div className="mt-3 grid items-start gap-3 sheet:grid-cols-2">
        {routes.length > 0 && (
          <ClosedSection title={nightRecords.departure.list} note={nightRecords.progress(gone.length, trips.length)}>
            <ul className="item-cards">
              {routes.map((route) => (
                <li key={route.id} className="px-1.5 py-1">
                  <RouteDeparture route={route} log={log} />
                </li>
              ))}
            </ul>
          </ClosedSection>
        )}
        <ClosedSection
          title={nightRecords.cleaning.title}
          note={nightRecords.progress(cleaning.length, CLEANING_AREAS.length)}
        >
          <CleaningList productionDate={log.productionDate} cleaning={cleaning} />
        </ClosedSection>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 px-1 sheet:px-0">
        <ReopenButton isReopening={isReopening} onReopen={onReopen} />
        <GuardedLink href={`/${language}/production/delivery-notes`} className={buttonStyles.link}>
          {messages.shopFloor.routes.notes}
        </GuardedLink>
        <GuardedLink href={`/${language}/orders/leftovers`} className={buttonStyles.link}>
          {text.writeLeftovers}
        </GuardedLink>
      </div>
    </>
  );
}
