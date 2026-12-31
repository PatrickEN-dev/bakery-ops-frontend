import { useMutation } from "@tanstack/react-query";
import type { ConfirmProduction } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import type { Catalog } from "@/domain/catalog";
import type { BreadLoss } from "@/domain/night-floor";
import { MAX_PRODUCED_UNITS, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { CountList } from "./count-list";
import { unitsToCount, withCounts } from "./counted-numbers";
import { StepForm } from "./step-form";

type ProductionFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  losses: BreadLoss[];
  counted: Record<string, number>;
  onCounted: (counted: Record<string, number>) => void;
  isNewStep: boolean;
  onConfirmed: () => void;
};

export function ProductionForm({
  run,
  catalog,
  losses,
  counted,
  isNewStep,
  onCounted,
  onConfirmed,
}: ProductionFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.production;
  const confirmProduction = useMutation({
    mutationFn: (command: ConfirmProduction) => bakeryApi.confirmProduction(command),
    onSuccess: onConfirmed,
  });

  const rows = catalog.products.map(({ id, name }) => {
    const expectedUnits = unitsToCount(run.orders, losses, id);
    return { id, name, expectedUnits, units: counted[id] ?? expectedUnits };
  });

  return (
    <StepForm
      label={text.tasks.picked}
      confirmLabel={text.confirmProduction}
      effect={text.productionEffect}
      differences={rows
        .filter(({ units, expectedUnits }) => units !== expectedUnits)
        .map(({ name, units, expectedUnits }) => ({
          name,
          now: format.units(units),
          expected: format.units(expectedUnits),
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
      <CountList
        rows={rows.map(({ id, name, expectedUnits, units }) => ({
          id,
          kind: "units",
          name,
          label: text.producedLabel(name),
          value: units,
          expected: expectedUnits,
          maximum: MAX_PRODUCED_UNITS,
        }))}
        onCount={(row) => onCounted(withCounts(counted, [row]))}
      />
    </StepForm>
  );
}
