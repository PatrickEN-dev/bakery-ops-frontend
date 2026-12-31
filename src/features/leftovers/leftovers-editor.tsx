import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { markSavedRow } from "@/components/side-panel/mark-saved-row";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Product } from "@/domain/catalog";
import type { Leftovers, LeftoversChange } from "@/domain/leftovers";
import { MAX_UNITS, totalUnits, unitsOf } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import type { NamedLeftovers } from "./leftovers-list";

type LeftoversEditorProps = {
  customer: NamedLeftovers;
  deliveryDate: IsoDate;
  productionDate: IsoDate;
  products: Product[];
  onSaved: (change: LeftoversChange) => void;
};

export function LeftoversEditor({ customer, deliveryDate, productionDate, products, onSaved }: LeftoversEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.leftovers;
  const { changes, change, valueSeen, hasChanges, finish } = usePanel();
  const { customerId, name, received, items } = customer;
  const savedItems = received.map(({ productId }) => ({ productId, units: unitsOf(items ?? [], productId) }));
  const draftItems = savedItems.map(({ productId, units }) => ({ productId, units: changes[productId] ?? units }));
  const nothingLeft = received.map(({ productId }) => ({ productId, units: 0 }));
  const isUntouched = items === null && !hasChanges;

  async function store(after: Leftovers["items"]) {
    const before =
      items && savedItems.map(({ productId, units }) => ({ productId, units: valueSeen(productId, units) ?? units }));
    await bakeryApi.recordLeftovers({ productionDate, deliveryDate, customerId, before, after });
    onSaved({ deliveryDate, customerId, before, after });
  }

  const answerNothing = useMutation({
    mutationFn: () => store(nothingLeft),
    onSuccess: () => {
      finish();
      void markSavedRow(customerId);
    },
  });

  return (
    <EditorPanel
      title={name}
      description={text.receivedOn(
        describeQuantities(localization, received, products),
        messages.onDay(format.weekdayInSentence(deliveryDate)),
      )}
      saveLabel={text.save}
      savesUnchanged={items === null}
      savedValues={Object.fromEntries(savedItems.map(({ productId, units }) => [productId, units]))}
      onSave={() => store(draftItems)}
    >
      <div className="grid gap-3 border-b border-line-soft pb-4">
        <p role="status" className="text-total">
          {isUntouched
            ? text.whatWasLeft
            : text.left(totalUnits(draftItems), describeQuantities(localization, draftItems, products))}
        </p>
        {items === null && (
          <Button
            variant="secondary"
            focusableWhenDisabled
            disabled={hasChanges || answerNothing.isPending}
            onClick={() => answerNothing.mutate()}
          >
            {text.left(0, "")}
          </Button>
        )}
      </div>
      <p aria-hidden="true" className="pt-3 text-right text-note text-soft">
        {text.unitsLeft}
      </p>
      <div className="divide-y divide-line-soft">
        {draftItems.map(({ productId, units }) => {
          const product = findById(products, productId);
          const receivedText = format.units(unitsOf(received, productId));
          const savedUnits = unitsOf(savedItems, productId);
          return (
            <NumberRow
              key={productId}
              kind="units"
              name={product.name}
              note={text.received(receivedText)}
              label={text.quantityLabel(product.name)}
              value={units}
              savedValue={savedUnits}
              savedText={items ? format.units(savedUnits) : undefined}
              maximum={MAX_UNITS}
              problem={units > unitsOf(received, productId) ? text.moreThanReceived(receivedText) : undefined}
              onChange={(typed, isRefused) => change(productId, typed, savedUnits, isRefused)}
            />
          );
        })}
      </div>
    </EditorPanel>
  );
}
