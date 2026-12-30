import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import type { Catalog } from "@/domain/catalog";
import {
  MAX_PRODUCED_UNITS,
  unitsOf,
  type ProductionRun,
  type ProductQuantity,
} from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { CountRow } from "./count-row";
import { StepForm } from "./step-form";

type ProductionFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  startingFrom: ProductQuantity[];
  onConfirmed: () => void;
};

export function ProductionForm({ run, catalog, startingFrom, onConfirmed }: ProductionFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const [typedUnits, setTypedUnits] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      startingFrom
        .filter(({ productId, units }) => units !== unitsOf(run.orders, productId))
        .map(({ productId, units }) => [productId, units]),
    ),
  );
  const confirmProduction = useMutation({ mutationFn: bakeryApi.confirmProduction, onSuccess: onConfirmed });

  const rows = catalog.products.map(({ id, name }) => {
    const orderedUnits = unitsOf(run.orders, id);
    return { id, name, orderedUnits, units: typedUnits[id] ?? orderedUnits };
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
      isSaving={confirmProduction.isPending}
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
            onChange={(typed) => setTypedUnits({ ...typedUnits, [id]: typed })}
          />
        ))}
      </ul>
    </StepForm>
  );
}
