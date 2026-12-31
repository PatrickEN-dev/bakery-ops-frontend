import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { dispatchedNightsQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Catalog } from "@/domain/catalog";
import { traceLot } from "@/domain/lot-trace";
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
        <h3 className="mt-6 text-section font-semibold">{text.whereItWent}</h3>
        {nights.length === 0 && <p className="mt-1 text-soft">{text.notUsedYet}</p>}
        <ul className="divide-y divide-line-soft">
          {nights.map(({ productionDate, grams, isDelivered, productIds, customers: received }) => (
            <li key={productionDate} className="grid gap-2 py-4">
              <p className="flex justify-between gap-4 font-semibold">
                <span className="first-letter:uppercase">
                  {text.night(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate))}
                </span>
                <span className="whitespace-nowrap">{inKilograms(grams)}</span>
              </p>
              <p>
                <span className="block text-note text-soft">{text.usedIn}</span>
                {format.list(productIds.map((id) => findById(products, id).name))}
              </p>
              <div>
                <p className="text-note text-soft">{isDelivered ? text.receivedBy : text.goesTo}</p>
                <ul>
                  {[...new Set(received.map(({ id, name = customerName(id) }) => name))].map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </div>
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
