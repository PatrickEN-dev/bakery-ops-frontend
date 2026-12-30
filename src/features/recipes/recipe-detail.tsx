import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { NumberField } from "@/components/number-field";
import { ShareBar } from "@/components/share-bar";
import type { Product } from "@/domain/catalog";
import { MAX_PRICE_CENTS, type RawMaterialMargin, type RecipeCost } from "@/domain/costing";
import { shareOf } from "@/domain/share";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

export type PricedRecipe = { product: Product; cost: RecipeCost; margin: RawMaterialMargin | null };

export function RecipeDetail({ product, cost, margin }: PricedRecipe) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.recipes;
  const setPackPrice = useMutation({ mutationFn: bakeryApi.setPackPrice });
  const setSalePrice = useMutation({ mutationFn: bakeryApi.setSalePrice });
  const { yieldUnits, waterGrams } = product.recipe;
  const formattedYield = format.units(yieldUnits);

  return (
    <div className="max-sheet:pt-3">
      <p className="text-soft max-sheet:px-4">{text.batchOf(formattedYield, product.bakedGrams)}</p>
      <table
        aria-label={text.sumLabel(product.name)}
        className="data-table has-fields mt-3 sheet:[&_tr>:first-child]:pl-0 sheet:[&_tr>:last-child]:pr-0"
      >
        <thead className="sheet:*:*:border-t-0 sheet:*:*:bg-white">
          <tr>
            <th scope="col">{text.ingredient}</th>
            <th scope="col" className="max-sheet:hidden">
              {text.amount}
            </th>
            <th scope="col">{text.packPrice}</th>
            <th scope="col" className="max-desk:hidden">
              {text.share}
            </th>
            <th scope="col">{text.cost}</th>
          </tr>
        </thead>
        <tbody>
          {cost.lines.map(({ ingredient, grams, costCents }) => {
            const amount = format.recipeKilograms(grams);
            const share = shareOf(costCents, cost.batchCostCents);
            const pack = describePacks(localization, ingredient, 1);
            return (
              <tr key={ingredient.id} className="*:h-20 sheet:*:h-12.5">
                <th scope="row">
                  {ingredient.name}
                  <small className="block text-note font-normal text-soft">
                    <span className="max-sheet:hidden">{pack}</span>
                    <span className="sheet:hidden">{text.kilograms(amount)}</span>
                  </small>
                </th>
                <td className="max-sheet:hidden">{amount}</td>
                <td>
                  <NumberField
                    kind="cents"
                    label={text.packPriceLabel(ingredient.name, pack)}
                    value={ingredient.packPriceCents}
                    maximum={MAX_PRICE_CENTS}
                    onCommit={(packPriceCents) =>
                      setPackPrice.mutateAsync({ ingredientId: ingredient.id, packPriceCents })
                    }
                    className="ml-auto w-24 sheet:w-26"
                  />
                  <small className="mt-1 block text-note text-soft sheet:hidden">{pack}</small>
                </td>
                <td className="max-desk:hidden">
                  <span className="flex items-center justify-end gap-3">
                    <ShareBar share={share} />
                    <span className="min-w-12">{format.percent(share)}</span>
                  </span>
                </td>
                <td>{format.price(costCents)}</td>
              </tr>
            );
          })}
          <tr className="text-soft *:h-10">
            <th scope="row">{text.water}</th>
            <td className="max-sheet:hidden">{format.recipeKilograms(waterGrams)}</td>
            <td>
              <span className="sheet:hidden">{text.kilograms(format.recipeKilograms(waterGrams))}</span>
            </td>
            <td className="max-desk:hidden" />
            <td />
          </tr>
        </tbody>
      </table>
      <dl className="border-t border-field pt-2 *:flex *:min-h-10 *:items-center *:justify-between *:gap-4 max-sheet:mx-4">
        <div>
          <dt>{text.batchCost}</dt>
          <dd className="font-medium">{format.price(cost.batchCostCents)}</dd>
        </div>
        <div>
          <dt>{text.costPerUnit(formattedYield)}</dt>
          <dd className="font-medium">{format.unitCost(cost.unitCostCents)}</dd>
        </div>
        <div>
          <dt>{text.salePrice}</dt>
          <dd>
            <NumberField
              kind="cents"
              label={text.salePriceLabel(product.name)}
              value={product.salePriceCents}
              maximum={MAX_PRICE_CENTS}
              onCommit={(salePriceCents) => setSalePrice.mutateAsync({ productId: product.id, salePriceCents })}
              className="w-24 sheet:w-26"
            />
          </dd>
        </div>
        <div className="mt-2 border-t border-field pt-2.5">
          <dt className="text-section font-semibold">{text.rawMaterialMargin}</dt>
          <dd>
            {margin === null ? text.noMargin : <strong className="text-margin">{format.percent(margin.marginRate)}</strong>}
          </dd>
        </div>
      </dl>
      {margin !== null && (
        <div className="mt-1.5 grid grid-cols-2 gap-y-1.5 text-note text-soft max-sheet:mx-4 max-sheet:pb-6">
          <div aria-hidden="true" className="col-span-2 flex h-2 gap-0.5 forced-color-adjust-none">
            <span
              className="rounded-mark bg-loss-sales inset-ring inset-ring-loss-sales-edge forced-colors:bg-[Canvas] forced-colors:inset-ring-[CanvasText]"
              style={{ width: `${Math.min(1, shareOf(cost.unitCostCents, product.salePriceCents)) * 100}%` }}
            />
            <span className="flex-1 rounded-mark bg-accent forced-colors:bg-[CanvasText]" />
          </div>
          <span>
            {text.cost} {format.unitCost(cost.unitCostCents)}
          </span>
          <span className="text-right">
            {text.margin} {format.unitCost(margin.marginCents)}
          </span>
        </div>
      )}
    </div>
  );
}
