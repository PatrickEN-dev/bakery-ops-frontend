"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { Button, buttonStyles } from "@/components/button";
import { countsOfNight, keptCounts } from "@/components/kept-counts";
import { useKeptValue } from "@/components/kept-value";
import { SegmentedControl } from "@/components/segmented-control";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { findById } from "@/domain/catalog";
import { deliveryNotes, shipment } from "@/domain/delivery-note";
import { PICKUP, routesOfTheNight } from "@/domain/plant";
import { catalogOfNight, quantitiesBeyond } from "@/domain/production-run";
import { describeNightPeriod } from "@/i18n/describe-night-period";
import { describeRoute } from "@/i18n/describe-route";
import { useLocalization } from "@/i18n/localization-provider";
import { CustomerNote } from "./customer-note";

export function DeliveryNotesScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.shopFloor.routes;
  const requestedRoute = useSearchParams().get("route");
  const [{ data: allItems }, { data: run }, { data: plant }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, plantQuery, nightFloorQuery],
  });
  const { dispatched } = countsOfNight(useKeptValue(keptCounts), run.productionDate);
  const catalog = catalogOfNight(run, allItems);
  const routes = routesOfTheNight(plant);
  const route = routes.find(({ id }) => id === requestedRoute) ?? routes[0];
  if (!route) return null;

  const isPickup = route.id === PICKUP;
  const departure = floor.departures.find(({ routeId }) => routeId === route.id) ?? null;
  const shipped = shipment(run, dispatched);
  const notes = deliveryNotes(run, catalog.products, plant, route, shipped, floor.losses);
  const missing = run.stage === "produced" ? quantitiesBeyond(shipped, run.produced) : [];
  const missingNames = missing.map(({ productId }) => findById(catalog.products, productId).name);
  const isBeforeCount = run.stage === "open" || run.stage === "picked";

  return (
    <div className="max-w-200 print:max-w-none">
      <div className="mb-4 max-sheet:[&_label]:px-1 print:hidden">
        <div className="mt-1 mb-2 flex min-h-11 items-center justify-between gap-x-4 px-1 sheet:px-0">
          <GuardedLink href={`/${language}/production`} className={buttonStyles.link}>
            {text.back}
          </GuardedLink>
          {notes.length > 0 && <Button onClick={() => window.print()}>{text.print}</Button>}
        </div>
        <SegmentedControl
          legend={messages.shopFloor.plant.sections.routes}
          options={routes.map(({ id, leavesAt }) => ({
            value: id,
            label: id === PICKUP ? text.pickupShort : format.time(leavesAt),
          }))}
          value={route.id}
          onChange={(id) => replaceAddress({ route: id })}
        />
      </div>
      <p className="hidden px-1 font-semibold print:block">{messages.bakeryName}</p>
      <Answer
        period={describeNightPeriod(localization, run.productionDate)}
        note={
          notes.length === 0 ? (
            text.emptyRoute
          ) : (
            <>
              <span className="block first-letter:uppercase">
                {isPickup ? text.pickupAt(format.time(route.leavesAt)) : text.loadFirst}
              </span>
              {isBeforeCount && text.beforeCount}
              {missing.length > 0 && (
                <span className="font-medium text-alert">
                  {messages.production.notEnoughProduced(format.list(missingNames))}
                </span>
              )}
            </>
          )
        }
      >
        {describeRoute(localization, route)}
      </Answer>
      <Arrival key={route.id}>
        <ol className="mt-4 grid gap-3">
          {notes.map(({ customerId, lines }, index) => (
            <CustomerNote
              key={customerId}
              name={findById(catalog.customers, customerId).name}
              stop={isPickup ? null : notes.length - index}
              departure={departure}
              lines={lines}
              products={catalog.products}
              productionDate={run.productionDate}
              plant={plant}
            />
          ))}
        </ol>
      </Arrival>
    </div>
  );
}
