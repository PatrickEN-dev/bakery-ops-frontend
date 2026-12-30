import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { DifferenceQuestion } from "@/components/difference-question";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Catalog } from "@/domain/catalog";
import { arrivedCostCents, doubtsAboutArrival, restOf } from "@/domain/receiving";
import type { OpenPurchase } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { ArrivedItem, arrivedPriceKey } from "./arrived-item";
import { describeArrivalDoubt, describePriceEffect } from "./describe-arrival";

type ArrivalEditorProps = {
  purchase: OpenPurchase;
  catalog: Catalog;
  onReceived: () => void;
  onCancelled: () => void;
};

export function ArrivalEditor({ purchase, catalog, onReceived, onCancelled }: ArrivalEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, finish } = usePanel();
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
        />
      ))}
      <p role="status" className="py-3">
        <span className="text-result font-semibold">{format.price(arrivedCostCents(arrived))}</span>
        <span className="block text-soft empty:hidden">
          {describePriceEffect(localization, purchase, arrived, catalog)}
        </span>
      </p>
      <Button variant="link" focusableWhenDisabled disabled={cancel.isPending} onClick={() => cancel.mutate()}>
        {text.cancelPurchase}
      </Button>
    </EditorPanel>
  );
}
