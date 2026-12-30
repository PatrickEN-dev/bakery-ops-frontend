import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { NumberField } from "@/components/number-field";
import type { Catalog } from "@/domain/catalog";
import { MAX_PRODUCED_UNITS, unitsOf, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { StepForm } from "./step-form";

type ProductionFormProps = { run: ProductionRun; catalog: Catalog };

export function ProductionForm({ run, catalog }: ProductionFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const [typedUnits, setTypedUnits] = useState<Record<string, number>>({});
  const confirmProduction = useMutation({ mutationFn: bakeryApi.confirmProduction });

  const rows = catalog.products.map((product) => {
    const orderedUnits = unitsOf(run.orders, product.id);
    return { product, orderedUnits, units: typedUnits[product.id] ?? orderedUnits };
  });

  return (
    <StepForm
      problem={undefined}
      confirmLabel={text.confirmProduction}
      isSaving={confirmProduction.isPending}
      onConfirm={() =>
        confirmProduction.mutate({
          productionDate: run.productionDate,
          produced: rows.map(({ product, units }) => ({ productId: product.id, units })),
        })
      }
    >
      <table aria-label={text.steps.production} className="w-full">
        <thead>
          <tr className="h-9 text-right align-bottom text-note font-stretch-88% *:pb-1 *:font-semibold">
            <th scope="col" className="text-left">
              {text.product}
            </th>
            <th scope="col">{text.ordered}</th>
            <th scope="col">{text.produced}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ product, orderedUnits, units }) => (
            <tr key={product.id} className="h-13 text-right sheet:h-11">
              <th scope="row" className="text-left font-normal">
                {product.name}
              </th>
              <td className="text-ink-soft">{format.units(orderedUnits)}</td>
              <td>
                <NumberField
                  kind="units"
                  label={text.producedLabel(product.name)}
                  value={units}
                  maximum={MAX_PRODUCED_UNITS}
                  isEdited={units !== orderedUnits}
                  onCommit={(typed) => setTypedUnits({ ...typedUnits, [product.id]: typed })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </StepForm>
  );
}
