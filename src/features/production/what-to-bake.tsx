import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { Panel } from "@/components/panel";
import { useSheetLayout } from "@/components/use-sheet-layout";
import type { Product } from "@/domain/catalog";
import { batchesFor, totalUnits, unitsOf, type Order } from "@/domain/production-run";
import { describeUnits } from "@/i18n/describe-units";
import { useLocalization } from "@/i18n/localization-provider";

type WhatToBakeProps = { orders: Order[]; products: Product[] };

export function WhatToBake({ orders, products }: WhatToBakeProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const titleId = useId();
  const isSheetLayout = useSheetLayout();
  const orderedUnits = totalUnits(orders);
  const total = describeUnits(localization, orderedUnits);

  const breads = (
    <ul className="divide-y divide-line-soft">
      {products.map((product) => {
        const units = unitsOf(orders, product.id);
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
          {text.whatToBakeUnits(total)}
          <ChevronDown aria-hidden="true" className="size-4.5 text-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-line-soft px-4 pb-1">{breads}</div>
      </details>
    );
  }
  return (
    <Panel aria-labelledby={titleId} className="px-6 pt-5 pb-3">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <h3 id={titleId} className="text-section font-semibold">
          {text.whatToBake}
        </h3>
        <span className="text-soft">{total}</span>
      </div>
      {breads}
    </Panel>
  );
}
