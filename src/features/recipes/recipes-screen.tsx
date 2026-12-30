"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { useState } from "react";
import { catalogQuery } from "@/api/queries";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { rawMaterialMargin, recipeCost } from "@/domain/costing";
import { useLocalization } from "@/i18n/localization-provider";
import { RecipeSum } from "./recipe-sum";

export function RecipesScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.recipes;
  const isSheetLayout = useSheetLayout();
  const { data: catalog } = useSuspenseQuery(catalogQuery(language));
  const [selectedId, setSelectedId] = useState(catalog.products[0]?.id);
  const recipes = catalog.products.map((product) => {
    const cost = recipeCost(product, catalog.ingredients);
    return { product, cost, margin: rawMaterialMargin(product.salePriceCents, cost.unitCostCents) };
  });
  const selected = recipes.find(({ product }) => product.id === selectedId);

  return (
    <>
      <p className="px-4 pt-1 text-ink-soft sheet:px-8">{text.note}</p>
      <div className="grid items-start pt-6 sheet:grid-cols-[320px_1fr] sheet:gap-x-12 sheet:px-8">
        <div>
          <p aria-hidden="true" className="flex justify-between px-4 pb-1 text-note font-semibold font-stretch-88%">
            <span>{text.product}</span>
            <span>{text.margin}</span>
          </p>
          <ul aria-label={text.productsLabel}>
          {recipes.map((recipe) => {
            const { product, cost, margin } = recipe;
            const isSelected = product.id === selectedId;
            return (
              <li key={product.id}>
                <button
                  type="button"
                  aria-expanded={isSheetLayout ? undefined : isSelected}
                  aria-current={isSheetLayout && isSelected}
                  onClick={() => setSelectedId(isSelected && !isSheetLayout ? undefined : product.id)}
                  className={cn(
                    "grid w-full grid-cols-[1fr_auto] gap-x-4 px-4 py-2 text-left -outline-offset-2 hover:underline",
                    isSelected && "bg-floor",
                  )}
                >
                  <span className="text-product font-semibold">{product.name}</span>
                  {margin !== null && (
                    <span className="text-right text-product font-semibold">
                      <span className="sr-only">{text.margin} </span>
                      {format.percent(margin)}
                    </span>
                  )}
                  <small className="col-start-1 text-note text-ink-soft">
                    {format.price(product.salePriceCents)}, {text.unitCost} {format.unitCost(cost.unitCostCents)}
                  </small>
                </button>
                {isSelected && !isSheetLayout && <RecipeSum {...recipe} />}
              </li>
            );
          })}
          </ul>
        </div>
        {isSheetLayout && selected && <RecipeSum {...selected} />}
      </div>
    </>
  );
}
