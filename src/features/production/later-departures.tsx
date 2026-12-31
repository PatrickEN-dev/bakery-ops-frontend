import { useId } from "react";
import { departureOf } from "@/domain/departure";
import type { Route } from "@/domain/plant";
import { RouteDeparture, type DepartureLog } from "./route-departure";

type LaterDeparturesProps = {
  title: string;
  routes: Route[];
  log: DepartureLog;
  keepsWritten?: boolean;
  className: string;
};

export function LaterDepartures({ title, routes, log, keepsWritten = false, className }: LaterDeparturesProps) {
  const headingId = useId();
  const { underWay, departures, lastChange } = log;
  const isWaiting = routes.some(({ id }) => underWay.some((day) => departureOf(departures, id, day) === null));
  const changed = lastChange?.after ?? lastChange?.before;
  const wasJustChanged = changed !== undefined && changed !== null && underWay.includes(changed.deliveryDate);
  if (!keepsWritten && !isWaiting && !wasJustChanged) return null;
  return (
    <section aria-labelledby={headingId} className={className}>
      <h3 id={headingId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {title}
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
