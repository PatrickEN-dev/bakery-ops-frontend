import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { Panel } from "@/components/panel";
import { ItemRow } from "@/components/side-panel/item-row";
import { useSheetLayout } from "@/components/use-sheet-layout";
import type { Product } from "@/domain/catalog";
import { doughSheet } from "@/domain/dough";
import type { Plant } from "@/domain/plant";
import { unitsOf, type Order } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

type WhatToMakeProps = { orders: Order[]; products: Product[]; plant: Plant };

export function WhatToMake({ orders, products, plant }: WhatToMakeProps) {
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
      {ordered.map(({ product, units }) => (
        <li key={product.id}>
          <ItemRow
            item={panelItems.dough(product)}
            action="see"
            className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto_3.5rem] items-center gap-x-3"
          >
            <span>{product.name} </span>
            <span className="text-note text-soft">
              {messages.shopFloor.dough.count(doughSheet(product, units, plant).doughs)}{" "}
            </span>
            <b className="text-right">{format.units(units)}</b>
          </ItemRow>
        </li>
      ))}
    </ul>
  );

  if (!isSheetLayout) {
    return (
      <details className="card lands group overflow-hidden bg-white">
        <summary className="flex min-h-12 items-center justify-between gap-4 rounded-panel px-4 font-medium -outline-offset-2">
          {text.whatToMakeTotal(total)}
          <ChevronDown aria-hidden="true" className="size-4.5 text-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-line-soft">{list}</div>
      </details>
    );
  }
  return (
    <Panel aria-labelledby={titleId} className="overflow-hidden pt-5">
      <div className="mb-1 flex items-baseline justify-between gap-4 px-5">
        <h3 id={titleId} className="text-section font-semibold">
          {text.whatToMake}
        </h3>
        <span className="text-soft">{total}</span>
      </div>
      {list}
    </Panel>
  );
}
