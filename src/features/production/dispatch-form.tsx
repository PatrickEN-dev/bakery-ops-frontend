import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, type ReactNode } from "react";
import type { ConfirmDispatch } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import { plantQuery } from "@/api/queries";
import { buttonStyles } from "@/components/button";
import { ChoiceRows } from "@/components/choice-rows";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Catalog, type Customer } from "@/domain/catalog";
import { stopsOfRoute } from "@/domain/delivery-note";
import { LEFT_OVER_DESTINATIONS, type LossDestination } from "@/domain/night-floor";
import { routesOfTheNight } from "@/domain/plant";
import { quantitiesBeyond, totalUnits, type ProducedQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import type { DispatchLine } from "./dispatch-lines";
import { headingOfRoute, RouteDeparture, type DepartureLog } from "./route-departure";
import { StepForm } from "./step-form";

type DispatchFormProps = {
  log: DepartureLog;
  produced: ProducedQuantity[];
  catalog: Catalog;
  lines: DispatchLine[];
  lostBread: ReactNode;
  destination: LossDestination;
  onDestination: (destination: LossDestination) => void;
  isNewStep: boolean;
  onConfirmed: () => void;
};

export function DispatchForm({
  log,
  produced,
  catalog,
  lines,
  lostBread,
  destination,
  onDestination,
  isNewStep,
  onConfirmed,
}: DispatchFormProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const { destinations } = messages.shopFloor.loss;
  const { question, went } = messages.doughRoom.leftOver;
  const panel = usePanel();
  const confirmDispatch = useMutation({
    mutationFn: (command: ConfirmDispatch) => bakeryApi.confirmDispatch(command),
    onSuccess: onConfirmed,
  });

  const dispatched = lines.map(({ order: { customerId, productId }, units }) => ({ customerId, productId, units }));
  const missing = quantitiesBeyond(dispatched, produced).map((quantity) => ({
    ...quantity,
    name: findById(catalog.products, quantity.productId).name,
  }));
  const [firstMissing] = missing;
  const leftOver = quantitiesBeyond(produced, dispatched);

  return (
    <StepForm
      label={text.tasks.produced}
      confirmLabel={text.confirmDispatch}
      effect={
        leftOver.length > 0
          ? `${text.leftOver(totalUnits(leftOver), describeQuantities(localization, leftOver, catalog.products))} ${went(destinations[destination])}.`
          : text.nothingLeftOver
      }
      problem={
        firstMissing && {
          text: text.notEnoughProduced(format.list(missing.map(({ name }) => name))),
          show: () => panel.open(firstMissing.productId),
        }
      }
      differences={lines
        .filter(({ units, order }) => units !== order.units)
        .map(({ customer, product, units, order }) => ({
          name: text.dispatchedLabel(product.name, customer.shortName),
          now: format.units(units),
          expected: format.units(order.units),
        }))}
      isWaiting={isNewStep || confirmDispatch.isPending}
      onConfirm={(signedBy) =>
        confirmDispatch.mutate({
          productionDate: log.productionDate,
          dispatched,
          signedBy,
          leftOverDestination: leftOver.length > 0 ? destination : undefined,
        })
      }
    >
      <div className="grid gap-4">
        {missing.length > 0 && (
          <ul className="item-cards">
            {missing.map(({ productId, name, units }) => (
              <li key={productId} className="bg-alert-pale">
                <ItemRow item={productId} action="change" className="grid min-h-15 content-center">
                  <span className="font-medium">{name}</span>
                  <span className="text-note font-semibold text-alert">
                    {text.missingUnits(
                      units,
                      describeQuantities(localization, [{ productId, units }], catalog.products),
                    )}
                  </span>
                </ItemRow>
              </li>
            ))}
          </ul>
        )}
        {lostBread}
        <Suspense>
          <CustomersByRoute customers={catalog.customers} lines={lines} log={log} />
        </Suspense>
        {leftOver.length > 0 && (
          <div className="item-card px-3.5 py-3">
            <ChoiceRows
              isCompact
              label={question}
              options={LEFT_OVER_DESTINATIONS.map((value) => ({ value, label: destinations[value] }))}
              value={destination}
              onChange={onDestination}
            />
          </div>
        )}
      </div>
    </StepForm>
  );
}

type CustomersByRouteProps = { customers: Customer[]; lines: DispatchLine[]; log: DepartureLog };

function CustomersByRoute({ customers, lines, log }: CustomersByRouteProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.production;
  const { data: plant } = useSuspenseQuery(plantQuery);
  const items = customers.map(({ id, shortName }) => ({ customerId: id, shortName }));
  return routesOfTheNight(plant).map((route) => {
    const stops = stopsOfRoute(plant, route, items);
    if (stops.length === 0) return null;
    const headingId = headingOfRoute(route);
    return (
      <section key={route.id} aria-labelledby={headingId}>
        <RouteDeparture route={route} log={log}>
          <GuardedLink
            href={`/${language}/production/delivery-notes?route=${route.id}`}
            aria-describedby={headingId}
            className={buttonStyles.link}
          >
            {messages.shopFloor.routes.note}
          </GuardedLink>
        </RouteDeparture>
        <ul className="item-cards">
          {stops.map(({ customerId, shortName }) => {
            const ownLines = lines.filter(({ order }) => order.customerId === customerId);
            const changes = ownLines.filter((line) => line.units !== line.order.units).length;
            return (
              <li key={customerId}>
                <ItemRow
                  item={customerId}
                  action="change"
                  className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4"
                >
                  <span>
                    <span className="font-medium">{shortName}</span>
                    <span className="block text-note text-soft">
                      {changes === 0 ? (
                        text.asOrdered
                      ) : (
                        <span className="rounded-field bg-butter px-1.5 text-ink">{text.changedLines(changes)}</span>
                      )}
                    </span>
                  </span>
                  <span className="text-result font-semibold">{format.units(totalUnits(ownLines))}</span>
                </ItemRow>
              </li>
            );
          })}
        </ul>
      </section>
    );
  });
}
