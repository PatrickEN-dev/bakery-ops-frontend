import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { NumberField } from "@/components/number-field";
import { Button } from "@/components/ui/button";
import type { Catalog } from "@/domain/catalog";
import {
  gramsOf,
  pickingList,
  type IngredientQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type PickingFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  balances: IngredientQuantity[];
  onConfirmed: () => void;
};

export function PickingForm({ run, catalog, balances, onConfirmed }: PickingFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const [typedGrams, setTypedGrams] = useState<Record<string, number>>({});
  const confirmPicking = useMutation({ mutationFn: bakeryApi.confirmPicking });

  const suggested = pickingList(run.orders, catalog);
  const rows = catalog.ingredients.map((ingredient) => {
    const suggestedGrams = gramsOf(suggested, ingredient.id);
    const grams = typedGrams[ingredient.id] ?? suggestedGrams;
    const balanceGrams = gramsOf(balances, ingredient.id);
    return { ingredient, suggestedGrams, grams, balanceGrams, isShort: grams > balanceGrams };
  });
  const short = rows.filter(({ isShort }) => isShort);

  function confirm() {
    const picked = rows.map(({ ingredient, grams }) => ({ ingredientId: ingredient.id, grams }));
    confirmPicking.mutate({ productionDate: run.productionDate, picked }, { onSuccess: onConfirmed });
  }

  return (
    <>
      <table aria-label={text.steps.picking} className="w-full">
        <thead>
          <tr className="h-9 text-right align-bottom text-note font-stretch-88% *:pb-1 *:font-semibold">
            <th scope="col" className="text-left">
              {text.ingredient}
            </th>
            <th scope="col" className="hidden sheet:table-cell">
              {text.recipeAmount}
            </th>
            <th scope="col">{text.inStock}</th>
            <th scope="col">{text.picked}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ ingredient, suggestedGrams, grams, balanceGrams, isShort }) => (
            <tr key={ingredient.id} className="h-13 text-right sheet:h-11">
              <th scope="row" className="text-left font-normal">
                {ingredient.name}
              </th>
              <td className="hidden text-ink-soft sheet:table-cell">
                {format.scaleKilograms(suggestedGrams)}
              </td>
              <td className={cn(isShort ? "font-semibold text-alert" : "text-ink-soft")}>
                {format.scaleKilograms(balanceGrams)}
              </td>
              <td>
                <NumberField
                  kind="grams"
                  label={text.pickedLabel(ingredient.name)}
                  value={grams}
                  isEdited={grams !== suggestedGrams}
                  onCommit={(typed) => setTypedGrams({ ...typedGrams, [ingredient.id]: typed })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p role="status" className="mt-4 font-semibold text-alert empty:hidden">
        {short.length > 0 &&
          text.notEnoughStock(format.list(short.map(({ ingredient }) => ingredient.name.toLowerCase())))}
      </p>
      <Button className="mt-4" disabled={short.length > 0 || confirmPicking.isPending} onClick={confirm}>
        {text.confirmPicking}
      </Button>
    </>
  );
}
