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
import type { ReceivedLots } from "@/domain/received-lots";
import { isFarFromUsual } from "@/domain/usual-leftovers";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { DefectiveBreads, type LeftLine } from "./defective-breads";
import type { NamedLeftovers } from "./leftovers-list";
import { LeftoversQuestion } from "./leftovers-question";

const defectKey = (productId: string) => `defect/${productId}`;

type LeftoversEditorProps = {
  customer: NamedLeftovers;
  deliveryDate: IsoDate;
  productionDate: IsoDate;
  products: Product[];
  usualUnits: number;
  lots: ReceivedLots[];
  onSaved: (change: LeftoversChange) => void;
};

export function LeftoversEditor({
  customer,
  deliveryDate,
  productionDate,
  products,
  usualUnits,
  lots,
  onSaved,
}: LeftoversEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.leftovers;
  const { changes, change, valueSeen, hasChanges, finish } = usePanel();
  const { customerId, name, received, items } = customer;
  const savedItems = received.map(({ productId }): LeftLine => {
    const saved = items?.find((item) => item.productId === productId);
    return { productId, units: saved?.units ?? 0, defectiveUnits: saved?.defectiveUnits ?? 0 };
  });
  const draftItems = savedItems.map(({ productId, units, defectiveUnits }): LeftLine => ({
    productId,
    units: changes[productId] ?? units,
    defectiveUnits: changes[defectKey(productId)] ?? defectiveUnits,
  }));
  const nothingLeft = received.map(({ productId }) => ({ productId, units: 0 }));
  const isUntouched = items === null && !hasChanges;
  const leftUnits = totalUnits(draftItems);
  const left = text.left(leftUnits, describeQuantities(localization, draftItems, products));
  const isDoubtful = leftUnits !== totalUnits(savedItems) && isFarFromUsual(usualUnits, leftUnits);

  async function store(after: Leftovers["items"]) {
    const before =
      items &&
      savedItems.map(({ productId, units, defectiveUnits }) => ({
        productId,
        units: valueSeen(productId, units) ?? units,
        defectiveUnits: valueSeen(defectKey(productId), defectiveUnits) ?? defectiveUnits,
      }));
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
      savedValues={Object.fromEntries(
        savedItems.flatMap(({ productId, units, defectiveUnits }) => [
          [productId, units],
          [defectKey(productId), defectiveUnits],
        ]),
      )}
      question={
        isDoubtful
          ? (answers) => (
              <LeftoversQuestion
                left={left}
                usualUnits={usualUnits}
                onConfirm={() => answers.save(() => store(draftItems))}
                onGoBack={answers.goBack}
              />
            )
          : undefined
      }
      onSave={() => store(draftItems)}
    >
      <div className="grid gap-3 pb-1">
        <p role="status" className="text-total">
          {isUntouched ? text.whatWasLeft : left}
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
      <p aria-hidden="true" className="pt-3 pr-3.5 pb-1 text-right text-note text-soft">
        {text.unitsLeft}
      </p>
      <div className="grid gap-1.5">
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
      <DefectiveBreads
        lines={draftItems}
        savedLines={savedItems}
        lots={lots}
        products={products}
        onChange={(productId, units, savedUnits, isRefused) =>
          change(defectKey(productId), units, savedUnits, isRefused)
        }
      />
    </EditorPanel>
  );
}
