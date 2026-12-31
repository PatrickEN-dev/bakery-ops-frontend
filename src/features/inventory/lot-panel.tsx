import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { dispatchedNightsQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Catalog } from "@/domain/catalog";
import { receiversOf, traceLot } from "@/domain/lot-trace";
import type { ProductionRun } from "@/domain/production-run";
import type { Lot } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { describeExpiry } from "./describe-lot";

type LotPanelProps = { lot: Lot; catalog: Catalog; run: ProductionRun };

export function LotPanel({ lot, catalog, run }: LotPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.ingredientLots;
  const panel = usePanel();
  const { products, customers, ingredients } = catalog;
  const ingredient = findById(ingredients, lot.ingredientId);
  const inKilograms = (grams: number) => messages.kilograms(format.kilograms(grams));
  const customerName = (id: string) =>
    customers.find((customer) => customer.id === id)?.name ?? messages.segments["special-order"];
  const { data: dispatchedNights } = useSuspenseQuery(dispatchedNightsQuery);
  const nights = traceLot(lot, { run, nights: dispatchedNights, products });
  const receivers = receiversOf(nights);
  const describeReceivers = () => {
    if (nights.every(({ isDelivered }) => isDelivered)) return text.receivedBy;
    return nights.some(({ isDelivered }) => isDelivered) ? text.receivedOrWill : text.goesTo;
  };
  const facts = [
    { label: text.lot, value: lot.code },
    { label: text.receivedOn, value: lot.receivedOn && format.fullDate(lot.receivedOn) },
    { label: text.stillHere, value: lot.grams > 0 ? inKilograms(lot.grams) : text.finished },
  ].filter(({ value }) => value !== null);
  return (
    <SidePanel title={ingredient.name} description={describeExpiry(localization, lot, run.productionDate)}>
      <PanelBody>
        <dl className="divide-y divide-line-soft border-b border-line-soft">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex min-h-12 items-center justify-between gap-4">
              <dt className="text-soft">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {nights.length === 0 && <p className="mt-4 text-soft">{text.notUsedYet}</p>}
        {receivers.length > 0 && (
          <>
            <h3 className="mt-6 text-section font-semibold">{describeReceivers()}</h3>
            <ul className="mt-1 divide-y divide-line-soft">
              {receivers.map(({ id, name = customerName(id), productionDates }) => (
                <li key={id} className="flex min-h-11 items-center justify-between gap-4 py-1.5">
                  {name}
                  {productionDates.length < nights.length && (
                    <span className="shrink-0 text-note text-soft">
                      {format.list(productionDates.toReversed().map(format.shortDate))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {nights.length > 0 && <h3 className="mt-6 text-section font-semibold">{text.nights}</h3>}
        <ul className="mb-2 divide-y divide-line-soft">
          {nights.map(({ productionDate, grams, isDelivered, productIds }) => (
            <li key={productionDate} className="py-3">
              <p className="flex justify-between gap-4 font-medium">
                <span className="first-letter:uppercase">
                  {text.night(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate))}
                </span>
                <span className="whitespace-nowrap">{inKilograms(grams)}</span>
              </p>
              <p className="text-note text-soft">{format.list(productIds.map((id) => findById(products, id).name))}</p>
              {!isDelivered && <p className="text-note font-medium">{text.notDelivered}</p>}
            </li>
          ))}
        </ul>
        <Button variant="quiet" onClick={() => panel.open(ingredient.id)}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {text.backTo(ingredient.name)}
        </Button>
      </PanelBody>
    </SidePanel>
  );
}
