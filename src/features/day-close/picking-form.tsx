import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import type { Catalog } from "@/domain/catalog";
import { gramsOf, pickingList, type IngredientQuantity, type ProductionRun } from "@/domain/production-run";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { CountRow, focusCountRow } from "./count-row";
import { StepForm } from "./step-form";

type PickingFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  balances: IngredientQuantity[];
  startingFrom: IngredientQuantity[];
  onConfirmed: () => void;
};

export function PickingForm({ run, catalog, balances, startingFrom, onConfirmed }: PickingFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const expected = pickingList(run.orders, catalog);
  const [typedGrams, setTypedGrams] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      startingFrom
        .filter(({ ingredientId, grams }) => grams !== gramsOf(expected, ingredientId))
        .map(({ ingredientId, grams }) => [ingredientId, grams]),
    ),
  );
  const confirmPicking = useMutation({ mutationFn: bakeryApi.confirmPicking, onSuccess: onConfirmed });

  const rows = catalog.ingredients.map(({ id, name }) => {
    const expectedGrams = gramsOf(expected, id);
    const grams = typedGrams[id] ?? expectedGrams;
    const balanceGrams = gramsOf(balances, id);
    return { id, name, expectedGrams, grams, balanceGrams, isShort: grams > balanceGrams };
  });
  const short = rows.filter(({ isShort }) => isShort);
  const [firstShort] = short;
  const kilograms = (grams: number) => messages.inventory.kilograms(format.scaleKilograms(grams));

  return (
    <StepForm
      label={text.tasks.open}
      confirmLabel={text.confirmPicking}
      effect={text.pickingEffect}
      problem={
        firstShort && {
          text: text.notEnoughStock(format.list(short.map(({ name }) => name.toLowerCase()))),
          show: () => focusCountRow(firstShort.id),
        }
      }
      differences={rows
        .filter(({ grams, expectedGrams }) => grams !== expectedGrams)
        .map(({ name, grams, expectedGrams }) => ({
          name,
          now: kilograms(grams),
          expected: kilograms(expectedGrams),
        }))}
      isSaving={confirmPicking.isPending}
      onConfirm={() =>
        confirmPicking.mutate({
          productionDate: run.productionDate,
          picked: rows.map(({ id: ingredientId, grams }) => ({ ingredientId, grams })),
        })
      }
    >
      <p className="px-4 pt-3 text-right text-note text-soft sheet:px-5">{text.inKilograms}</p>
      <ul className="divide-y divide-line-soft">
        {rows.map(({ id, name, expectedGrams, grams, balanceGrams, isShort }) => (
          <CountRow
            key={id}
            id={id}
            kind="grams"
            name={name}
            label={text.pickedLabel(name)}
            value={grams}
            expected={expectedGrams}
            maximum={MAX_STOCK_GRAMS}
            problem={isShort ? text.onlyInStock(kilograms(balanceGrams)) : undefined}
            onChange={(typed) => setTypedGrams({ ...typedGrams, [id]: typed })}
          />
        ))}
      </ul>
    </StepForm>
  );
}
