import { useMutation } from "@tanstack/react-query";
import type { ConfirmProduction } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Catalog } from "@/domain/catalog";
import { heldCarts, openStops, type NightFloor } from "@/domain/night-floor";
import type { Cart } from "@/domain/oven-program";
import { MAX_PRODUCED_UNITS, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { CountList } from "./count-list";
import { unitsToCount, withCounts } from "./counted-numbers";
import { panelItems } from "./panel-items";
import { StepForm } from "./step-form";
import { StoppedQuestion } from "./stopped-question";

type ProductionFormProps = {
  run: ProductionRun;
  catalog: Catalog;
  floor: NightFloor;
  carts: Cart[];
  counted: Record<string, number>;
  onCounted: (counted: Record<string, number>) => void;
  isNewStep: boolean;
  onConfirmed: () => void;
};

export function ProductionForm({
  run,
  catalog,
  floor,
  carts,
  counted,
  isNewStep,
  onCounted,
  onConfirmed,
}: ProductionFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.production;
  const panel = usePanel();
  const held = heldCarts(carts, floor);
  const stops = openStops(floor);
  const confirmProduction = useMutation({
    mutationFn: (command: ConfirmProduction) => bakeryApi.confirmProduction(command),
    onSuccess: onConfirmed,
  });

  const rows = catalog.products.map(({ id, name }) => {
    const expectedUnits = unitsToCount(run.orders, floor.losses, id);
    return { id, name, expectedUnits, units: counted[id] ?? expectedUnits };
  });

  return (
    <StepForm
      label={text.tasks.picked}
      confirmLabel={text.confirmProduction}
      effect={text.productionEffect}
      question={
        held.length === 0 && stops.length === 0
          ? undefined
          : ({ goOn, goBack }) => (
              <StoppedQuestion
                carts={held}
                stops={stops}
                onLost={(cartNumber) => {
                  goBack();
                  panel.open(panelItems.lossOfCart(cartNumber));
                }}
                onConfirm={goOn}
                onGoBack={goBack}
              />
            )
      }
      differences={rows
        .filter(({ units, expectedUnits }) => units !== expectedUnits)
        .map(({ name, units, expectedUnits }) => ({
          name,
          now: format.units(units),
          expected: format.units(expectedUnits),
        }))}
      isWaiting={isNewStep || confirmProduction.isPending}
      onConfirm={(signedBy) =>
        confirmProduction.mutate({
          productionDate: run.productionDate,
          signedBy,
          produced: rows.map(({ id: productId, units }) => ({ productId, units })),
        })
      }
    >
      <p className="px-3 pb-1 text-right text-note text-soft">{text.inUnits}</p>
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
