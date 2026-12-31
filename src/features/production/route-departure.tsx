import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import type { IsoDate } from "@/domain/calendar";
import type { Departure } from "@/domain/night-floor";
import { PICKUP, type Route } from "@/domain/plant";
import { describeRoute } from "@/i18n/describe-route";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

export type DepartureChange = { before: Departure | null; after: Departure | null };

export type DepartureLog = {
  productionDate: IsoDate;
  routes: Route[];
  departures: Departure[];
  lastChange: DepartureChange | null;
  onChanged: (change: DepartureChange | null) => void;
};

type RouteDepartureProps = { route: Route; log: DepartureLog; children?: ReactNode };

export function RouteDeparture({ route, log, children }: RouteDepartureProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.nightRecords.departure;
  const { triggerFor } = usePanel();
  const { productionDate, routes, departures, lastChange, onChanged } = log;
  const headingId = headingOfRoute(route);
  const departure = departures.find(({ routeId }) => routeId === route.id) ?? null;
  const leave = useMutation({
    mutationFn: (after: Departure) => bakeryApi.saveDeparture({ productionDate, before: null, after }),
    onSuccess: (_, after) => onChanged({ before: null, after }),
  });

  const describeDeparture = ({ at, driver }: Departure) =>
    driver === "" ? text.at(format.timeOf(at)) : text.atWith(format.timeOf(at), driver);

  function describeChange(): string | null {
    const changed = lastChange?.after ?? lastChange?.before;
    if (!lastChange || changed?.routeId !== route.id) return null;
    if (JSON.stringify(departure) !== JSON.stringify(lastChange.after)) return null;
    return lastChange.after ? text.saved : text.removed;
  }

  async function undo() {
    if (!lastChange) return;
    await bakeryApi.saveDeparture({ productionDate, before: lastChange.after, after: lastChange.before });
  }

  return (
    <>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 px-2 py-1">
        <div>
          <h3 id={headingId} className="font-semibold first-letter:uppercase">
            {describeRoute(localization, route, routes)}
          </h3>
          {departure && <p className="text-note text-soft">{describeDeparture(departure)}</p>}
        </div>
        <div className="flex items-center gap-x-4">
          {route.id !== PICKUP && (
            <Button
              variant="quiet"
              aria-describedby={headingId}
              focusableWhenDisabled
              disabled={leave.isPending}
              {...(departure
                ? triggerFor(panelItems.departure(route.id))
                : { onClick: () => leave.mutate({ routeId: route.id, driver: "", at: new Date().toISOString() }) })}
            >
              {departure ? text.driver : text.left}
            </Button>
          )}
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
