import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { NumberField } from "@/components/number-field";
import type { Product } from "@/domain/catalog";
import { MAX_PRICE_CENTS, type RecipeCost } from "@/domain/costing";
import { useLocalization } from "@/i18n/localization-provider";

type RecipeSumProps = { product: Product; cost: RecipeCost; margin: number | null };

const wideOnly = "hidden wide:table-cell";

export function RecipeSum({ product, cost, margin }: RecipeSumProps) {
  const { messages, format } = useLocalization();
  const text = messages.recipes;
  const setPackPrice = useMutation({ mutationFn: bakeryApi.setPackPrice });
  const setSalePrice = useMutation({ mutationFn: bakeryApi.setSalePrice });
  const { yieldUnits, waterGrams } = product.recipe;
  const formattedYield = format.units(yieldUnits);

  return (
    <section aria-labelledby="recipe" className="max-w-200 px-4 pt-4 pb-10 sheet:p-0">
      <h2 id="recipe" className="text-section font-bold">
        {product.name}
      </h2>
      <p className="text-ink-soft">{text.batchOf(formattedYield, product.bakedGrams)}</p>
      <table aria-label={text.sumLabel(product.name)} className="mt-4 w-full">
        <thead>
          <tr className="h-8 text-right align-bottom text-note font-stretch-88% *:pb-1 *:font-semibold">
            <th scope="col" className="text-left">
              {text.ingredient}
            </th>
            <th scope="col">{text.amount}</th>
            <th scope="col">{text.packPrice}</th>
            <th scope="col" className={wideOnly}>
              {text.share}
            </th>
            <th scope="col">{text.cost}</th>
          </tr>
        </thead>
        <tbody>
          {cost.lines.map(({ ingredient, grams, costCents }) => {
            const pack = messages.packSize(
              messages.packs(ingredient.packKind, 1, format.units(1)),
              format.recipeKilograms(ingredient.packGrams),
            );
            return (
              <tr key={ingredient.id} className="h-14 text-right sheet:h-12">
                <th scope="row" className="text-left font-normal">
                  {ingredient.name}
                  <small className="block text-note text-ink-soft">{pack}</small>
                </th>
                <td>{format.recipeKilograms(grams)}</td>
                <td>
                  <NumberField
                    kind="cents"
                    label={text.packPriceLabel(ingredient.name, pack)}
                    value={ingredient.packPriceCents}
                    maximum={MAX_PRICE_CENTS}
                    onCommit={(packPriceCents) =>
                      setPackPrice.mutateAsync({ ingredientId: ingredient.id, packPriceCents })
                    }
                  />
                </td>
                <td className={`${wideOnly} text-ink-soft`}>
                  {cost.batchCostCents > 0 && format.percent(costCents / cost.batchCostCents)}
                </td>
                <td className="pl-3">{format.price(costCents)}</td>
              </tr>
            );
          })}
          <tr className="h-10 text-right text-ink-soft">
            <th scope="row" className="text-left font-normal">
              {text.water}
            </th>
            <td>{format.recipeKilograms(waterGrams)}</td>
            <td />
            <td className={wideOnly} />
            <td />
          </tr>
        </tbody>
      </table>
      <dl className="border-t-2 border-ink pt-2 *:flex *:min-h-10 *:items-center *:justify-between *:gap-4">
        <div>
          <dt>{text.batchCost}</dt>
          <dd className="font-semibold">{format.price(cost.batchCostCents)}</dd>
        </div>
        <div>
          <dt>{text.costPerUnit(formattedYield)}</dt>
          <dd className="font-semibold">{format.unitCost(cost.unitCostCents)}</dd>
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
              className="pr-0"
            />
          </dd>
        </div>
        <div className="mt-2 border-t-2 border-ink pt-2">
          <dt className="text-product">{text.rawMaterialMargin}</dt>
          <dd className="text-right">
            {margin === null ? (
              text.noMargin
            ) : (
              <>
                <span className="mr-3 text-ink-soft">
                  {format.unitCost(product.salePriceCents - cost.unitCostCents)}
                </span>
                <span className="text-title font-bold font-stretch-75%">{format.percent(margin)}</span>
              </>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}
