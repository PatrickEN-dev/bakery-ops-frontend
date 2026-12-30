"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { catalogQuery, productionRunQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { WorkArea } from "@/components/work-area";
import { findById } from "@/domain/catalog";
import { leastProfitableFirst, rawMaterialMargin, recipeCost } from "@/domain/costing";
import { CENTS_PER_REAL } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { RecipeEditor } from "./recipe-editor";

export function RecipesScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.recipes;
  const { item } = usePanel();
  const [{ data: catalog }, { data: run }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery],
  });
  const [lastChange, setLastChange] = useState<SavedChange | null>(null);
  const [idsAsOpened] = useState(() => leastProfitableFirst(catalog).map(({ id }) => id));

  const marginOf = (productId: string) => {
    const product = findById(catalog.products, productId);
    return rawMaterialMargin(product.salePriceCents, recipeCost(product, catalog.ingredients).unitCostCents);
  };
  const [weakest] = leastProfitableFirst(catalog);
  const weakestRate = weakest ? (marginOf(weakest.id)?.marginRate ?? null) : null;
  const describeWeakest = () => {
    if (!weakest) return text.title;
    return weakestRate !== null && weakestRate <= 0 ? text.losesMoney(weakest.name) : text.earnsTheLeast(weakest.name);
  };
  const opened = catalog.products.find(({ id }) => id === item);

  return (
    <WorkArea
      answer={
        <Answer
          period={text.period}
          note={
            weakestRate !== null && weakestRate > 0 && text.outOfEachReal(format.price(weakestRate * CENTS_PER_REAL))
          }
        >
          {describeWeakest()}
        </Answer>
      }
      panel={
        opened && (
          <RecipeEditor
            key={opened.id}
            product={opened}
            catalog={catalog}
            productionDate={run.productionDate}
            onSaved={setLastChange}
          />
        )
      }
    >
      <SavedChangeNotice change={lastChange} onUndone={() => setLastChange(null)} />
      <ul aria-label={text.products} className="divide-y divide-line-soft overflow-hidden rounded-panel bg-white">
        {idsAsOpened.map((id) => {
          const { name, salePriceCents } = findById(catalog.products, id);
          const rate = marginOf(id)?.marginRate ?? null;
          return (
            <li key={id}>
              <ItemRow
                item={id}
                action="change"
                className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sheet:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_4.5rem]"
              >
                <span>
                  <span className="font-medium">{name}</span>
                  <span className="block text-note text-soft">{text.soldAt(format.price(salePriceCents))}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-2 overflow-hidden rounded-mark bg-bar forced-color-adjust-none max-sheet:hidden forced-colors:bg-[GrayText]"
                >
                  <span
                    className="bg-accent forced-colors:bg-[CanvasText]"
                    style={{ width: `${Math.max(0, rate ?? 0) * 100}%` }}
                  />
                </span>
                <span className="text-right">
                  <span className="sr-only">{text.left} </span>
                  {rate === null ? (
                    <span className="text-note text-soft">{text.noPrice}</span>
                  ) : (
                    <span className={rate <= 0 ? "text-result font-semibold text-alert" : "text-result font-semibold"}>
                      {format.wholePercent(rate)}
                    </span>
                  )}
                </span>
              </ItemRow>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 px-1 text-soft sheet:px-0">{text.note}</p>
    </WorkArea>
  );
}
