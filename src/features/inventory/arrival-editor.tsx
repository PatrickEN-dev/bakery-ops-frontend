import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { DifferenceQuestion } from "@/components/difference-question";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { arrivedCostCents, doubtsAboutArrival, restOf } from "@/domain/receiving";
import type { OpenPurchase } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { ArrivedItem, arrivedLotKeys, arrivedPriceKey, usualExpiry } from "./arrived-item";
import { describeArrivalDoubt, describePriceEffect } from "./describe-arrival";

type ArrivalEditorProps = {
  purchase: OpenPurchase;
  catalog: Catalog;
  today: IsoDate;
  onReceived: () => void;
  onCancelled: () => void;
};

export function ArrivalEditor({ purchase, catalog, today, onReceived, onCancelled }: ArrivalEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, texts, finish } = usePanel();
  const cancel = useMutation({
    mutationFn: () => bakeryApi.cancelPurchase(purchase.id),
    onSuccess: () => {
      onCancelled();
      finish();
    },
  });

  const supplierName = findById(catalog.suppliers, purchase.supplierId).name;
  const arrived = purchase.items.map(({ ingredientId, packs, packPriceCents }) => ({
    ingredientId,
    packs: changes[ingredientId] ?? packs,
    packPriceCents: changes[arrivedPriceKey(ingredientId)] ?? packPriceCents,
    expiresOn:
      texts[arrivedLotKeys.expiry(ingredientId)] ?? usualExpiry(findById(catalog.ingredients, ingredientId), today),
    lotCode: texts[arrivedLotKeys.code(ingredientId)],
  }));
  const nothingArrived = arrived.every(({ packs }) => packs === 0);
  const doubts = doubtsAboutArrival(purchase, arrived);

  async function receive() {
    await bakeryApi.receivePurchase({ purchaseId: purchase.id, items: arrived });
    onReceived();
  }

  return (
    <EditorPanel
      title={text.receiveTitle}
      description={supplierName}
      saveLabel={text.confirmArrival}
      warning={nothingArrived ? messages.errors["nothing-arrived"] : undefined}
      note={restOf(purchase, arrived) ? text.restStays : undefined}
      savesUnchanged
      question={
        doubts.length > 0
          ? (answers) => (
              <DifferenceQuestion
                description={supplierName}
                differences={doubts.map((doubt) => describeArrivalDoubt(localization, doubt, catalog.ingredients))}
                confirmLabel={text.confirmArrival}
                onConfirm={() => answers.save(receive)}
                onGoBack={answers.goBack}
              />
            )
          : undefined
      }
      onSave={receive}
    >
      {purchase.items.map((ordered) => (
        <ArrivedItem
          key={ordered.ingredientId}
          ingredient={findById(catalog.ingredients, ordered.ingredientId)}
          ordered={ordered}
          today={today}
        />
      ))}
      <p role="status" className="py-3">
        <span className="text-result font-semibold">{format.price(arrivedCostCents(arrived))}</span>
        <span className="block text-soft empty:hidden">
          {describePriceEffect(localization, purchase, arrived, catalog)}
        </span>
      </p>
      <RemoveButton label={text.cancelPurchase} isRemoving={cancel.isPending} onRemove={cancel.mutate} />
    </EditorPanel>
  );
}
