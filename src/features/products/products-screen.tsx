"use client";

import { useEffect, useState } from "react";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { cn } from "@/components/cn";
import { NEW_ITEM, NewItemButton } from "@/components/new-item-button";
import { RowList } from "@/components/row-list";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { WorkArea } from "@/components/work-area";
import { findById } from "@/domain/catalog";
import { leastProfitableFirst, rawMaterialMargin, recipeCost } from "@/domain/costing";
import { CENTS_PER_REAL } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { CatalogNotice } from "./catalog-notice";
import { ProductEditor } from "./product-editor";

export function ProductsScreen() {
  const { messages, format } = useLocalization();
  const text = messages.products;
  const { item } = usePanel();
  const use = useForecast();
  const { catalog } = use;
  const [lastChange, setLastChange] = useState<SavedCatalogChange | null>(null);
  const [idsBeforeSaving, setIdsBeforeSaving] = useState<string[] | null>(null);
  useEffect(() => () => setIdsBeforeSaving(null), []);

  const marginOf = (productId: string) => {
    const product = findById(catalog.products, productId);
    const { unitCostCents } = recipeCost(product, catalog.ingredients);
    return { ...rawMaterialMargin(product.salePriceCents, unitCostCents), unitCostCents };
  };
  const sorted = leastProfitableFirst(catalog);
  const [weakest] = sorted;
  const weakestRate = weakest ? marginOf(weakest.id).marginRate : 0;
  const describeWeakest = () => {
    if (!weakest) return messages.screens.products;
    return weakestRate <= 0 ? text.losesMoney(weakest.name) : text.lowestMargin(weakest.name);
  };
  const shownIds = idsBeforeSaving ?? sorted.map(({ id }) => id);
  const createdFirst = catalog.products.filter(({ id }) => !shownIds.includes(id)).toReversed();
  const inPlace = shownIds.flatMap((shownId) => catalog.products.find(({ id }) => id === shownId) ?? []);
  const opened = catalog.products.find(({ id }) => id === item) ?? null;

  function showSaved(change: SavedCatalogChange) {
    setIdsBeforeSaving(shownIds);
    setLastChange(change);
  }

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer
          period={text.period}
          note={weakestRate > 0 && text.outOfEachReal(format.price(weakestRate * CENTS_PER_REAL))}
          action={<NewItemButton label={text.newProduct} />}
        >
          {describeWeakest()}
        </Answer>
      }
      panel={
        (opened || item === NEW_ITEM) && <ProductEditor key={item} product={opened} use={use} onSaved={showSaved} />
      }
    >
      <div className="has-[p]:mb-3">
        <CatalogNotice saved={lastChange} use={use} onUndone={() => setLastChange(null)} />
      </div>
      <RowList aria-label={text.products}>
        {[...createdFirst, ...inPlace].map(({ id, name, salePriceCents }) => {
          const { marginRate: rate, unitCostCents } = marginOf(id);
          return (
            <li key={id}>
              <ItemRow
                item={id}
                action="change"
                className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2 sheet:gap-x-4 sheet:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(4.5rem,auto)]"
              >
                <span>
                  <span className="font-medium">{name}</span>
                  <span className="block text-note text-soft">{`${text.soldAt(format.price(salePriceCents))}, ${text.costs(format.price(unitCostCents))}`}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-2 overflow-hidden rounded-mark bg-white forced-color-adjust-none max-sheet:hidden forced-colors:bg-[GrayText]"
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
