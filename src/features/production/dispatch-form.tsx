import { useMutation } from "@tanstack/react-query";
import type { ConfirmDispatch } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { quantitiesBeyond, totalUnits, type ProducedQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import type { DispatchLine } from "./dispatch-lines";
import { StepForm } from "./step-form";

type DispatchFormProps = {
  productionDate: IsoDate;
  produced: ProducedQuantity[];
  catalog: Catalog;
  lines: DispatchLine[];
  isNewStep: boolean;
  onConfirmed: () => void;
};

export function DispatchForm({ productionDate, produced, catalog, lines, isNewStep, onConfirmed }: DispatchFormProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const panel = usePanel();
  const confirmDispatch = useMutation({
    mutationFn: (command: ConfirmDispatch) => bakeryApi.confirmDispatch(command),
    onSuccess: onConfirmed,
  });

  const dispatched = lines.map(({ order: { customerId, productId }, units }) => ({ customerId, productId, units }));
  const missing = quantitiesBeyond(dispatched, produced).map((quantity) => ({
    ...quantity,
    name: findById(catalog.products, quantity.productId).name,
  }));
  const [firstMissing] = missing;
  const leftOver = quantitiesBeyond(produced, dispatched);

  return (
    <StepForm
      label={text.tasks.produced}
      confirmLabel={text.confirmDispatch}
      effect={
        leftOver.length > 0
          ? text.leftOver(totalUnits(leftOver), describeQuantities(localization, leftOver, catalog.products))
          : text.nothingLeftOver
      }
      problem={
        firstMissing && {
          text: text.notEnoughProduced(format.list(missing.map(({ name }) => name))),
          show: () => panel.open(firstMissing.productId),
        }
      }
      differences={lines
        .filter(({ units, order }) => units !== order.units)
        .map(({ customer, product, units, order }) => ({
          name: text.dispatchedLabel(product.name, customer.shortName),
          now: format.units(units),
          expected: format.units(order.units),
        }))}
      isWaiting={isNewStep || confirmDispatch.isPending}
      onConfirm={() => confirmDispatch.mutate({ productionDate, dispatched })}
    >
      <ul className="divide-y divide-line-soft overflow-hidden rounded-t-panel">
        {missing.map(({ productId, name, units }) => (
          <li key={productId} className="bg-alert-pale">
            <ItemRow item={productId} action="change" className="grid min-h-15 content-center">
              <span className="font-medium">{name}</span>
              <span className="text-note font-semibold text-alert">
                {text.missingUnits(units, describeQuantities(localization, [{ productId, units }], catalog.products))}
              </span>
            </ItemRow>
          </li>
        ))}
        {catalog.customers.map(({ id, shortName }) => {
          const ownLines = lines.filter(({ order }) => order.customerId === id);
          const units = totalUnits(ownLines);
          const changes = ownLines.filter((line) => line.units !== line.order.units).length;
          return (
            <li key={id}>
              <ItemRow
                item={id}
                action="change"
                className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4"
              >
                <span>
                  <span className="font-medium">{shortName}</span>
                  <span className="block text-note text-soft">
                    {changes === 0 ? (
                      text.asOrdered
                    ) : (
                      <span className="rounded-field bg-butter px-1.5 text-ink">{text.changedLines(changes)}</span>
                    )}
                  </span>
                </span>
                <span className="text-result font-semibold">{format.units(units)}</span>
              </ItemRow>
            </li>
          );
        })}
      </ul>
    </StepForm>
  );
}
