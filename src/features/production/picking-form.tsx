import { useMutation } from "@tanstack/react-query";
import type { ConfirmPicking } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import type { Catalog } from "@/domain/catalog";
import { gramsOf, pickingList, type IngredientQuantity, type ProductionRun } from "@/domain/production-run";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { CountList } from "./count-list";
import { focusCountRow } from "./count-row";
import { withCounts } from "./counted-numbers";
import { StepForm } from "./step-form";

type PickingFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  balances: IngredientQuantity[];
  start: string | null;
  counted: Record<string, number>;
  onCounted: (counted: Record<string, number>) => void;
  isNewStep: boolean;
  onConfirmed: () => void;
};

export function PickingForm({
  run,
  catalog,
  balances,
  start,
  counted,
  isNewStep,
  onCounted,
  onConfirmed,
}: PickingFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.production;
  const expected = pickingList(run.orders, catalog);
  const confirmPicking = useMutation({
    mutationFn: (command: ConfirmPicking) => bakeryApi.confirmPicking(command),
    onSuccess: onConfirmed,
  });

  const rows = catalog.ingredients.map(({ id, name }) => {
    const expectedGrams = gramsOf(expected, id);
    const grams = counted[id] ?? expectedGrams;
    const balanceGrams = gramsOf(balances, id);
    return { id, name, expectedGrams, grams, balanceGrams, isShort: grams > balanceGrams };
  });
  const short = rows.filter(({ isShort }) => isShort);
  const [firstShort] = short;
  const kilograms = (grams: number) => messages.kilograms(format.scaleKilograms(grams));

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
      isWaiting={isNewStep || confirmPicking.isPending}
      onConfirm={(signedBy) =>
        confirmPicking.mutate({
          productionDate: run.productionDate,
          signedBy,
          picked: rows.map(({ id: ingredientId, grams }) => ({ ingredientId, grams })),
        })
      }
    >
      {start && <p className="px-1 pb-2 text-soft sheet:px-0">{start}</p>}
      <p className="px-3 pb-1 text-right text-note text-soft">{text.inKilograms}</p>
      <CountList
        rows={rows.map(({ id, name, expectedGrams, grams, balanceGrams, isShort }) => ({
          id,
          kind: "grams",
          name,
          label: text.pickedLabel(name),
          value: grams,
          expected: expectedGrams,
          maximum: MAX_STOCK_GRAMS,
          problem: isShort ? text.onlyInStock(kilograms(balanceGrams)) : undefined,
        }))}
        onCount={(row) => onCounted(withCounts(counted, [row]))}
      />
    </StepForm>
  );
}
