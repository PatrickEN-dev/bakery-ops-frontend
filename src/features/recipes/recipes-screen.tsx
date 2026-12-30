"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { catalogQuery } from "@/api/queries";
import { Disclosure } from "@/components/disclosure";
import { Panel } from "@/components/panel";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { ScreenIntro } from "@/components/screen";
import { rawMaterialMargin, recipeCost, type RawMaterialMargin } from "@/domain/costing";
import { useLocalization } from "@/i18n/localization-provider";
import { RecipeDetail, type PricedRecipe } from "./recipe-detail";

export function RecipesScreen() {
  const { language, messages } = useLocalization();
  const isSheetLayout = useSheetLayout();
  const { data: catalog } = useSuspenseQuery(catalogQuery(language));
  const recipes = catalog.products.map((product) => {
    const cost = recipeCost(product, catalog.ingredients);
    return { product, cost, margin: rawMaterialMargin(product.salePriceCents, cost.unitCostCents) };
  });
  return (
    <>
      <ScreenIntro>{messages.recipes.note}</ScreenIntro>
      {isSheetLayout ? <RecipeBook recipes={recipes} /> : <RecipeList recipes={recipes} />}
    </>
  );
}

function RecipeBook({ recipes }: { recipes: PricedRecipe[] }) {
  const text = useLocalization().messages.recipes;
  const [selectedId, setSelectedId] = useState(recipes[0]?.product.id);
  const selected = recipes.find(({ product }) => product.id === selectedId);
  return (
    <Panel className="grid grid-cols-[16.5rem_minmax(0,1fr)] wide:grid-cols-[21rem_minmax(0,1fr)]">
      <div className="border-r border-line px-2 pb-3">
        <p
          aria-hidden="true"
          className="flex h-10 items-center justify-between px-3 text-note font-medium text-soft"
        >
          <span>{text.product}</span>
          <span>{text.margin}</span>
        </p>
        <ul aria-label={text.productsLabel}>
          {recipes.map((recipe) => (
            <li key={recipe.product.id}>
              <button
                type="button"
                aria-current={recipe.product.id === selectedId}
                onClick={() => setSelectedId(recipe.product.id)}
                className="grid w-full grid-cols-[1fr_auto] gap-x-4 rounded-control px-3 py-1.5 text-left font-semibold -outline-offset-2 hover:bg-tint aria-[current=true]:bg-band forced-colors:aria-[current=true]:outline-2 forced-colors:aria-[current=true]:outline-[Highlight]"
              >
                {recipe.product.name}
                <span className="text-right">
                  <span className="sr-only">{text.margin} </span>
                  <Margin value={recipe.margin} />
                </span>
                <small className="col-start-1 text-note font-normal text-soft">
                  <PriceAndCost recipe={recipe} />
                </small>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {selected && (
        <section aria-labelledby="recipe" className="max-w-220 px-6 pt-5 pb-6">
          <h2 id="recipe" className="text-figure font-semibold">
            {selected.product.name}
          </h2>
          <RecipeDetail key={selected.product.id} {...selected} />
        </section>
      )}
    </Panel>
  );
}

function RecipeList({ recipes }: { recipes: PricedRecipe[] }) {
  const text = useLocalization().messages.recipes;
  return (
    <Panel aria-label={text.productsLabel}>
      {recipes.map((recipe, index) => (
        <Disclosure
          key={recipe.product.id}
          startsOpen={index === 0}
          title={recipe.product.name}
          figure={<Margin value={recipe.margin} />}
          detail={<PriceAndCost recipe={recipe} />}
          figureDetail={text.margin}
        >
          <RecipeDetail {...recipe} />
        </Disclosure>
      ))}
    </Panel>
  );
}

function Margin({ value }: { value: RawMaterialMargin | null }) {
  const { messages, format } = useLocalization();
  return value === null ? <span className="text-small">{messages.recipes.noMargin}</span> : format.percent(value.marginRate);
}

function PriceAndCost({ recipe: { product, cost } }: { recipe: PricedRecipe }) {
  const { messages, format } = useLocalization();
  return `${format.price(product.salePriceCents)}, ${messages.recipes.unitCost} ${format.unitCost(cost.unitCostCents)}`;
}
