import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import type { IsoDate } from "@/domain/calendar";
import { departureOf } from "@/domain/departure";
import type { Departure } from "@/domain/night-floor";
import { PICKUP, type Route } from "@/domain/plant";
import { describeDeparture } from "@/i18n/describe-departure";
import { describeRoute } from "@/i18n/describe-route";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

export type DepartureChange = { before: Departure | null; after: Departure | null };

export type DepartureLog = {
  productionDate: IsoDate;
  deliveryDates: IsoDate[];
  underWay: IsoDate[];
  routes: Route[];
  departures: Departure[];
  lastChange: DepartureChange | null;
  onChanged: (change: DepartureChange | null) => void;
};

const line = "flex min-h-11 flex-wrap items-center justify-between gap-x-4 px-2 py-1";

type RouteDepartureProps = { route: Route; log: DepartureLog; children?: ReactNode };

export function RouteDeparture({ route, log, children }: RouteDepartureProps) {
  const localization = useLocalization();
  const { format } = localization;
  const headingId = headingOfRoute(route);
  const heading = (
    <h3 id={headingId} className="font-semibold first-letter:uppercase">
      {describeRoute(localization, route, log.routes)}
    </h3>
  );
  const [onlyDate, ...laterDates] = log.deliveryDates;
  if (route.id !== PICKUP && onlyDate && laterDates.length === 0) {
    return (
      <Trip route={route} deliveryDate={onlyDate} log={log} name={heading} nameIds={headingId}>
        {children}
      </Trip>
    );
  }
  return (
    <>
      <div className={line}>
        {heading}
        {children}
      </div>
      {route.id !== PICKUP &&
        log.underWay.map((deliveryDate) => {
          const dayId = `${headingId}-${deliveryDate}`;
          return (
            <Trip
              key={deliveryDate}
              route={route}
              deliveryDate={deliveryDate}
              log={log}
              name={<p id={dayId}>{format.weekday(deliveryDate)}</p>}
              nameIds={`${headingId} ${dayId}`}
            />
          );
        })}
    </>
  );
}

type TripProps = {
  route: Route;
  deliveryDate: IsoDate;
  log: DepartureLog;
  name: ReactNode;
  nameIds: string;
  children?: ReactNode;
};

function Trip({ route, deliveryDate, log, name, nameIds, children }: TripProps) {
  const localization = useLocalization();
  const { shopFloor, production } = localization.messages;
  const text = shopFloor.nightRecords.departure;
  const { triggerFor } = usePanel();
  const { productionDate, departures, lastChange, onChanged } = log;
  const trip = { routeId: route.id, deliveryDate };
  const departure = departureOf(departures, route.id, deliveryDate);
  const leave = useMutation({
    mutationFn: (after: Departure) => bakeryApi.saveDeparture({ productionDate, before: null, after }),
    onSuccess: (_, after) => onChanged({ before: null, after }),
  });

  function describeChange(): string | null {
    const changed = lastChange?.after ?? lastChange?.before;
    if (!lastChange || !changed || departureOf([changed], route.id, deliveryDate) === null) return null;
    if (JSON.stringify(departure) !== JSON.stringify(lastChange.after)) return null;
    return lastChange.after ? text.saved : text.removed;
  }

  const nextAction = () => {
    if (!departure) return text.left;
    return departure.driver === "" ? text.driver : production.reopen;
  };

  async function undo() {
    if (!lastChange) return;
    await bakeryApi.saveDeparture({ productionDate, before: lastChange.after, after: lastChange.before });
  }

  return (
    <>
      <div className={line}>
        <div>
          {name}
          {departure && <p className="text-note text-soft">{describeDeparture(localization, departure)}</p>}
        </div>
        <div className="flex items-center gap-x-4">
          <Button
            variant="quiet"
            aria-describedby={nameIds}
            focusableWhenDisabled
            disabled={leave.isPending}
            {...(departure
              ? triggerFor(panelItems.departure(trip))
              : { onClick: () => leave.mutate({ ...trip, driver: "", at: new Date().toISOString() }) })}
          >
            {nextAction()}
          </Button>
          {children}
        </div>
      </div>
      <div className="px-1 pb-2 has-[>:empty]:hidden">
        <UndoNotice text={describeChange()} onUndo={undo} onUndone={() => onChanged(null)} />
      </div>
    </>
  );
}

export function headingOfRoute({ id }: Route): string {
  return `route-${id}`;
}
