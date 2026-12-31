import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { Button, buttonStyles } from "@/components/button";
import { SegmentedControl } from "@/components/segmented-control";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { findById, type Catalog } from "@/domain/catalog";
import { deliveryNotes, shipment } from "@/domain/delivery-note";
import type { NightFloor } from "@/domain/night-floor";
import type { PastNight } from "@/domain/past-night";
import { PICKUP, routesOfTheNight, type Plant } from "@/domain/plant";
import { catalogOfNight, quantitiesBeyond, type ProductionRun } from "@/domain/production-run";
import { describeNightPeriod } from "@/i18n/describe-night-period";
import { describeRoute } from "@/i18n/describe-route";
import { useLocalization } from "@/i18n/localization-provider";
import { nameOfReceiver } from "@/i18n/name-of-receiver";
import { CustomerNote } from "./customer-note";

type NotesOfNightProps<Path extends string> = {
  run: ProductionRun;
  plant: Plant;
  floor: Pick<NightFloor, "losses" | "departures">;
  specialOrders?: PastNight["specialOrders"];
  catalog: Catalog;
  countedToShip?: Record<string, number>;
  backHref: Route<Path>;
};

export function NotesOfNight<Path extends string>({
  run,
  plant,
  floor,
  specialOrders = [],
  catalog: allItems,
  countedToShip = {},
  backHref,
}: NotesOfNightProps<Path>) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.routes;
  const requestedRoute = useSearchParams().get("route");
  const catalog = catalogOfNight(run, allItems);
  const routes = routesOfTheNight(plant);
  const route = routes.find(({ id }) => id === requestedRoute) ?? routes[0];
  if (!route) return null;

  const isPickup = route.id === PICKUP;
  const departure = floor.departures.find(({ routeId }) => routeId === route.id) ?? null;
  const shipped = shipment(run, countedToShip);
  const notes = deliveryNotes(run, catalog.products, plant, route, shipped, floor.losses);
  const missing = run.stage === "produced" ? quantitiesBeyond(shipped, run.produced) : [];
  const missingNames = missing.map(({ productId }) => findById(catalog.products, productId).name);
  const isBeforeCount = run.stage === "open" || run.stage === "picked";

  return (
    <div className="max-w-200 print:max-w-none">
      <div className="mb-4 max-sheet:[&_fieldset]:flex-wrap max-sheet:[&_label]:px-1 print:hidden">
        <div className="mt-1 mb-2 flex min-h-11 items-center justify-between gap-x-4 px-1 sheet:px-0">
          <GuardedLink href={backHref} className={buttonStyles.link}>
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
              name={nameOfReceiver(localization, customerId, catalog.customers, specialOrders)}
              address={catalog.customers.find(({ id }) => id === customerId)?.address}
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
