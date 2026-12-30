import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { NumberField } from "@/components/number-field";
import type { Catalog } from "@/domain/catalog";
import {
  gramsOf,
  pickingList,
  type IngredientQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { StepForm } from "./step-form";

type PickingFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  balances: IngredientQuantity[];
};

export function PickingForm({ run, catalog, balances }: PickingFormProps) {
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

  return (
    <StepForm
      label={text.steps.picking}
      problem={
        short.length > 0
          ? text.notEnoughStock(format.list(short.map(({ ingredient }) => ingredient.name.toLowerCase())))
          : undefined
      }
      confirmLabel={text.confirmPicking}
      isSaving={confirmPicking.isPending}
      onConfirm={() =>
        confirmPicking.mutate({
          productionDate: run.productionDate,
          picked: rows.map(({ ingredient, grams }) => ({ ingredientId: ingredient.id, grams })),
        })
      }
    >
      <table aria-label={text.steps.picking} className="data-table has-fields">
        <thead>
          <tr>
            <th scope="col">
              {text.ingredient}
            </th>
            <th scope="col" className="max-sheet:hidden">
              {text.recipeAmount}
            </th>
            <th scope="col">{text.inStock}</th>
            <th scope="col">{text.picked}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ ingredient, suggestedGrams, grams, balanceGrams, isShort }) => (
            <tr key={ingredient.id}>
              <th scope="row">
                {ingredient.name}
              </th>
              <td className="text-soft max-sheet:hidden">
                {format.scaleKilograms(suggestedGrams)}
              </td>
              <td className={cn(isShort ? "font-semibold text-alert" : "text-soft")}>
                {format.scaleKilograms(balanceGrams)}
              </td>
              <td>
                <NumberField
                  commitsWhileTyping
                  kind="grams"
                  label={text.pickedLabel(ingredient.name)}
                  value={grams}
                  isEdited={grams !== suggestedGrams}
                  className="ml-auto w-24 sheet:w-26"
                  onCommit={(typed) => setTypedGrams({ ...typedGrams, [ingredient.id]: typed })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </StepForm>
  );
}
