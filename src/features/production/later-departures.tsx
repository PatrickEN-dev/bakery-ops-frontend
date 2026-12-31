import { useId } from "react";
import { departureOf } from "@/domain/departure";
import type { Route } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { RouteDeparture, type DepartureLog } from "./route-departure";

type LaterDeparturesProps = { routes: Route[]; log: DepartureLog };

export function LaterDepartures({ routes, log }: LaterDeparturesProps) {
  const { messages } = useLocalization();
  const headingId = useId();
  const { underWay, departures, lastChange } = log;
  const isWaiting = routes.some(({ id }) => underWay.some((day) => departureOf(departures, id, day) === null));
  const changed = lastChange?.after ?? lastChange?.before;
  const wasJustChanged = changed !== undefined && changed !== null && underWay.includes(changed.deliveryDate);
  if (!isWaiting && !wasJustChanged) return null;
  return (
    <section aria-labelledby={headingId} className="mt-6">
      <h3 id={headingId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {messages.shopFloor.nightRecords.departure.list}
      </h3>
      <ul className="item-cards">
        {routes.map((route) => (
          <li key={route.id} className="px-1.5 py-1">
            <RouteDeparture route={route} log={log} />
          </li>
        ))}
      </ul>
    </section>
  );
}
