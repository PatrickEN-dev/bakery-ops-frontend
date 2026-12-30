import { useMutation } from "@tanstack/react-query";
import type { ConfirmProduction } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import type { Catalog } from "@/domain/catalog";
import { MAX_PRODUCED_UNITS, unitsOf, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { CountRow } from "./count-row";
import { withCounts } from "./counted-numbers";
import { StepForm } from "./step-form";

type ProductionFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  counted: Record<string, number>;
  onCounted: (counted: Record<string, number>) => void;
  isNewStep: boolean;
  onConfirmed: () => void;
};

export function ProductionForm({ run, catalog, counted, isNewStep, onCounted, onConfirmed }: ProductionFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.production;
  const confirmProduction = useMutation({
    mutationFn: (command: ConfirmProduction) => bakeryApi.confirmProduction(command),
    onSuccess: onConfirmed,
  });

  const rows = catalog.products.map(({ id, name }) => {
    const orderedUnits = unitsOf(run.orders, id);
    return { id, name, orderedUnits, units: counted[id] ?? orderedUnits };
  });

  return (
    <StepForm
      label={text.tasks.picked}
      confirmLabel={text.confirmProduction}
      effect={text.productionEffect}
      differences={rows
        .filter(({ units, orderedUnits }) => units !== orderedUnits)
        .map(({ name, units, orderedUnits }) => ({
          name,
          now: format.units(units),
          expected: format.units(orderedUnits),
        }))}
      isWaiting={isNewStep || confirmProduction.isPending}
      onConfirm={() =>
        confirmProduction.mutate({
          productionDate: run.productionDate,
          produced: rows.map(({ id: productId, units }) => ({ productId, units })),
        })
      }
    >
      <p className="px-4 pt-3 text-right text-note text-soft sheet:px-5">{text.inUnits}</p>
      <ul className="divide-y divide-line-soft">
        {rows.map(({ id, name, orderedUnits, units }) => (
          <CountRow
            key={id}
            id={id}
            kind="units"
            name={name}
            label={text.producedLabel(name)}
            value={units}
            expected={orderedUnits}
            maximum={MAX_PRODUCED_UNITS}
            onChange={(typed) => onCounted(withCounts(counted, [{ key: id, counted: typed, expected: orderedUnits }]))}
          />
        ))}
      </ul>
    </StepForm>
  );
}
