import { useSuspenseQueries } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { nightFloorQuery, pastNightsQuery, plantQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { CopyButton } from "@/components/copy-button";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { withTonight } from "@/domain/bread-lot";
import { findById, type Catalog } from "@/domain/catalog";
import { receiversOf, traceLot } from "@/domain/lot-trace";
import type { ProductionRun } from "@/domain/production-run";
import type { Lot } from "@/domain/stock";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { nameOfReceiver } from "@/i18n/name-of-receiver";
import { describeBreadLots, describeExpiry } from "./describe-lot";

type LotPanelProps = { lot: Lot; catalog: Catalog; run: ProductionRun };

export function LotPanel({ lot, catalog, run }: LotPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.ingredientLots;
  const panel = usePanel();
  const { products, customers, ingredients } = catalog;
  const ingredient = findById(ingredients, lot.ingredientId);
  const inKilograms = (grams: number) => messages.kilograms(format.kilograms(grams));
  const [{ data: pastNights }, { data: floor }, { data: plant }] = useSuspenseQueries({
    queries: [pastNightsQuery, nightFloorQuery, plantQuery],
  });
  const traced = traceLot(lot, withTonight(pastNights, { run, floor, plant, specialOrders: [] }), catalog);
  const nights = traced.map(({ productionDate, grams, isDelivered, breads }) => ({
    productionDate,
    isDelivered,
    title: text.night(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate)),
    used: inKilograms(grams),
    breads: breads.map((bread) => ({
      id: bread.productId,
      name: findById(products, bread.productId).name,
      lots: describeBreadLots(localization, bread),
      units: format.units(bread.units),
    })),
  }));
  const receivers = receiversOf(traced).map(({ id, name, quantities, productionDates }) => ({
    id,
    name: name ?? nameOfReceiver(localization, id, customers, []),
    quantities: describeQuantities(localization, quantities, products),
    dates:
      productionDates.length < traced.length ? format.list(productionDates.toReversed().map(format.shortDate)) : null,
  }));
  const describeReceivers = () => {
    if (nights.every(({ isDelivered }) => isDelivered)) return text.receivedBy;
    return nights.some(({ isDelivered }) => isDelivered) ? text.receivedOrWill : text.goesTo;
  };
  const expiry = describeExpiry(localization, lot, run.productionDate);
  const facts = [
    { label: text.lot, value: lot.code },
    { label: text.receivedOn, value: lot.receivedOn && format.fullDate(lot.receivedOn) },
    { label: text.stillHere, value: lot.grams > 0 ? inKilograms(lot.grams) : text.finished },
  ].filter(({ value }) => value !== null);
  const list = [
    lot.code === null ? ingredient.name : messages.pastNights.lotOfBread(ingredient.name, lot.code),
    expiry,
    ...nights.flatMap(({ title, breads }) => [
      "",
      title,
      ...breads.map(({ name, lots, units }) => `${name}, ${lots}: ${units}`),
    ]),
    "",
    describeReceivers(),
    ...receivers.map(({ name, quantities }) => `${name}: ${quantities}`),
  ].join("\n");
  return (
    <SidePanel title={ingredient.name} description={expiry}>
      <PanelBody>
        <dl className="item-cards *:px-3.5">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex min-h-12 items-center justify-between gap-4">
              <dt className="text-soft">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {nights.length === 0 && <p className="mt-4 mb-2 text-soft">{text.notUsedYet}</p>}
        {receivers.length > 0 && (
          <>
            <h3 className="mt-6 text-section font-semibold">{describeReceivers()}</h3>
            <ul className="item-cards mt-2 *:px-3.5">
              {receivers.map(({ id, name, quantities, dates }) => (
                <li key={id} className="flex min-h-11 items-center justify-between gap-4 py-1.5">
                  <span className="max-w-2/3 wrap-break-word">
                    {name}
                    {dates && <span className="block text-note text-soft">{dates}</span>}
                  </span>
                  <span className="text-right font-medium">{quantities}</span>
                </li>
              ))}
            </ul>
            <CopyButton
              text={list}
              label={messages.pastNights.copyList}
              copiedLabel={messages.pastNights.listCopied}
              variant="secondary"
              className="mt-3 w-full"
            />
          </>
        )}
        {nights.length > 0 && (
          <>
            <h3 className="mt-6 text-section font-semibold">{text.nights}</h3>
            <ul className="item-cards mt-2 mb-2 *:px-3.5">
              {nights.map(({ productionDate, title, used, isDelivered, breads }) => (
                <li key={productionDate} className="py-3">
                  <p className="flex justify-between gap-4 font-medium">
                    <span className="max-w-2/3 wrap-break-word first-letter:uppercase">{title}</span>
                    <span className="whitespace-nowrap">{used}</span>
                  </p>
                  <ul className="mt-1 grid gap-1 text-small empty:hidden">
                    {breads.map(({ id, name, lots, units }) => (
                      <li key={id} className="flex justify-between gap-4">
                        <span className="max-w-2/3 wrap-break-word">
                          {name} <span className="block text-note text-soft">{lots}</span>
                        </span>
                        <span>{units}</span>
                      </li>
                    ))}
                  </ul>
                  {!isDelivered && <p className="mt-1 text-note font-medium">{text.notDelivered}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
        <Button variant="quiet" onClick={() => panel.open(ingredient.id)}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {text.backTo(ingredient.name)}
        </Button>
      </PanelBody>
    </SidePanel>
  );
}
