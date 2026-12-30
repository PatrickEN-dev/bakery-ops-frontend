"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import {
  catalogQuery,
  historyQuery,
  planAdjustmentsQuery,
  productionRunQuery,
  specialOrdersQuery,
  stockQuery,
} from "@/api/queries";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { WorkArea } from "@/components/work-area";
import { findById } from "@/domain/catalog";
import { leastProfitableFirst, rawMaterialMargin, recipeCost } from "@/domain/costing";
import { CENTS_PER_REAL } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { CatalogNotice, type SavedCatalogChange } from "./catalog-notice";
import { BLANK_PRODUCT } from "./product-draft";
import { ProductEditor } from "./product-editor";

export function ProductsScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.products;
  const { item, triggerFor } = usePanel();
  const [
    { data: catalog },
    { data: run },
    { data: planAdjustments },
    { data: specialOrders },
    { data: stock },
    { data: history },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery(language),
      productionRunQuery,
      planAdjustmentsQuery,
      specialOrdersQuery,
      stockQuery,
      historyQuery,
    ],
  });
  const use = { catalog, run, planAdjustments, specialOrders, stock, history };
  const [lastChange, setLastChange] = useState<SavedCatalogChange | null>(null);
  const [idsAsOpened] = useState(() => leastProfitableFirst(catalog).map(({ id }) => id));

  const marginOf = (productId: string) => {
    const product = findById(catalog.products, productId);
    const { unitCostCents } = recipeCost(product, catalog.ingredients);
    return { ...rawMaterialMargin(product.salePriceCents, unitCostCents), unitCostCents };
  };
  const [weakest] = leastProfitableFirst(catalog);
  const weakestRate = weakest ? marginOf(weakest.id).marginRate : 0;
  const describeWeakest = () => {
    if (!weakest) return messages.screens.products;
    return weakestRate <= 0 ? text.losesMoney(weakest.name) : text.lowestMargin(weakest.name);
  };
  const createdFirst = catalog.products.filter(({ id }) => !idsAsOpened.includes(id)).toReversed();
  const asOpened = idsAsOpened.flatMap((openedId) => catalog.products.find(({ id }) => id === openedId) ?? []);
  const opened = catalog.products.find(({ id }) => id === item) ?? null;

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer
          period={text.period}
          note={weakestRate > 0 && text.outOfEachReal(format.price(weakestRate * CENTS_PER_REAL))}
        >
          {describeWeakest()}
        </Answer>
      }
      panel={
        (opened || item === BLANK_PRODUCT.id) && (
          <ProductEditor key={item} product={opened} use={use} onSaved={setLastChange} />
        )
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1">
        <Button variant="secondary" {...triggerFor(BLANK_PRODUCT.id)}>
          <Plus aria-hidden="true" className="mr-1.5 size-4.5" />
          {text.newProduct}
        </Button>
        <CatalogNotice saved={lastChange} use={use} onUndone={() => setLastChange(null)} />
      </div>
      <RowList aria-label={text.products}>
        {[...createdFirst, ...asOpened].map(({ id, name, salePriceCents }) => {
          const { marginRate: rate, unitCostCents } = marginOf(id);
          return (
            <li key={id}>
              <ItemRow
                item={id}
                action="change"
                className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2 sheet:gap-x-4 sheet:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_4.5rem]"
              >
                <span>
                  <span className="font-medium">{name}</span>
                  <span className="block text-note text-soft">{`${text.soldAt(format.price(salePriceCents))}, ${text.costs(format.price(unitCostCents))}`}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-2 overflow-hidden rounded-mark bg-side forced-color-adjust-none max-sheet:hidden forced-colors:bg-[GrayText]"
                >
                  <span
                    className="draws-along bg-accent forced-colors:bg-[CanvasText]"
                    style={{ width: `${Math.max(0, rate) * 100}%` }}
                  />
                </span>
                <span className="text-right">
                  <span className="sr-only">{text.margin} </span>
                  <span className={cn("text-result font-semibold", rate <= 0 && "text-alert")}>
                    {format.wholePercent(rate)}
                  </span>
                </span>
              </ItemRow>
            </li>
          );
        })}
      </RowList>
      <p className="mt-3 px-1 text-soft sheet:px-0">{text.note}</p>
      <SpreadsheetLink>{text.importPrices}</SpreadsheetLink>
    </WorkArea>
  );
}
