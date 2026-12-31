import { useId } from "react";
import { cn } from "@/components/cn";
import { ItemRow } from "@/components/side-panel/item-row";
import { useSheetLayout } from "@/components/use-sheet-layout";
import type { Product } from "@/domain/catalog";
import { doughRecordOf, doughSheet, inOrderOf, isDoughRight } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import type { DoughRecord } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import { unitsOf, type Order } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { ClosedSection } from "./closed-section";
import { panelItems } from "./panel-items";
import { PrintButton } from "./print-button";

type WhatToMakeProps = {
  orders: Order[];
  products: Product[];
  plant: Plant;
  doughs: PlannedDough[];
  records: DoughRecord[];
};

export function WhatToMake({ orders, products, plant, doughs, records }: WhatToMakeProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const { doughs: doughText } = messages.doughRoom;
  const titleId = useId();
  const isSheetLayout = useSheetLayout();
  const total = describeQuantities(localization, orders, products);
  const ordered = inOrderOf(doughs, products)
    .map((product) => ({ product, units: unitsOf(orders, product.id) }))
    .filter(({ units }) => units > 0);

  const describeDoughs = (product: Product, units: number): { told: string; isRight: boolean } => {
    const planned = doughs.filter(({ productId }) => productId === product.id);
    const [first] = planned;
    if (!first)
      return { told: messages.shopFloor.dough.count(doughSheet(product, units, plant).doughs), isRight: true };
    const made = planned.map((dough) => doughRecordOf(records, dough)).filter((record) => record !== null);
    const wrong = made.filter((record) => !isDoughRight(product, record)).length;
    if (wrong > 0) return { told: doughText.madeWrong(made.length, first.count, wrong), isRight: false };
    return {
      told:
        made.length > 0
          ? doughText.made(made.length, first.count)
          : doughText.first(first.count, format.time(first.startsAt)),
      isRight: true,
    };
  };

  const list = (
    <ul className="item-cards">
      {ordered.map(({ product, units }) => {
        const { told, isRight } = describeDoughs(product, units);
        return (
          <li key={product.id}>
            <ItemRow
              item={panelItems.dough(product)}
              action="see"
              layout="compact"
              className="grid min-h-13 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-1.5"
            >
              <span>
                {product.name}{" "}
                <span className={cn("block text-note", isRight ? "text-soft" : "font-medium text-alert")}>{told} </span>
              </span>
              <b className="text-right">{format.units(units)}</b>
            </ItemRow>
          </li>
        );
      })}
    </ul>
  );

  if (!isSheetLayout) {
    return (
      <ClosedSection title={text.whatToMakeTotal(total)}>
        {list}
        <PrintButton className="mt-1 px-2" />
      </ClosedSection>
    );
  }
  return (
    <section aria-labelledby={titleId} className="lands pt-2">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h3 id={titleId} className="text-section font-semibold">
          {text.whatToMake}
        </h3>
        <span className="text-soft">{total}</span>
      </div>
      {list}
      <PrintButton className="mt-1" />
    </section>
  );
}
