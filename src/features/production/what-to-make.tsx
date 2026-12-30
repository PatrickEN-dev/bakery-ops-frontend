import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { Panel } from "@/components/panel";
import { useSheetLayout } from "@/components/use-sheet-layout";
import type { Product } from "@/domain/catalog";
import { batchesFor, unitsOf, type Order } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";

type WhatToMakeProps = { orders: Order[]; products: Product[] };

export function WhatToMake({ orders, products }: WhatToMakeProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const titleId = useId();
  const isSheetLayout = useSheetLayout();
  const total = describeQuantities(localization, orders, products);
  const ordered = products
    .map((product) => ({ product, units: unitsOf(orders, product.id) }))
    .filter(({ units }) => units > 0);

  const list = (
    <ul className="divide-y divide-line-soft">
      {ordered.map(({ product, units }) => {
        const batches = batchesFor(product, units);
        return (
          <li key={product.id} className="grid min-h-10 grid-cols-[minmax(0,1fr)_auto_3.5rem] items-center gap-x-3">
            {product.name}
            <span className="text-note text-soft">{messages.batches(batches, format.batches(batches))}</span>
            <b className="text-right">{format.units(units)}</b>
          </li>
        );
      })}
    </ul>
  );

  if (!isSheetLayout) {
    return (
      <details className="group rounded-panel bg-white">
        <summary className="flex min-h-12 items-center justify-between gap-4 rounded-panel px-4 font-medium -outline-offset-2">
          {text.whatToMakeTotal(total)}
          <ChevronDown aria-hidden="true" className="size-4.5 text-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-line-soft px-4 pb-1">{list}</div>
      </details>
    );
  }
  return (
    <Panel aria-labelledby={titleId} className="px-6 pt-5 pb-3">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <h3 id={titleId} className="text-section font-semibold">
          {text.whatToMake}
        </h3>
        <span className="text-soft">{total}</span>
      </div>
      {list}
    </Panel>
  );
}
