import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Catalog } from "@/domain/catalog";
import { MAX_UNITS } from "@/domain/production-run";
import type { OpenPurchase } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";

type ArrivalEditorProps = {
  purchase: OpenPurchase;
  catalog: Catalog;
  onReceived: () => void;
  onCancelled: () => void;
};

export function ArrivalEditor({ purchase, catalog, onReceived, onCancelled }: ArrivalEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const { changes, change, finish } = usePanel();
  const cancel = useMutation({
    mutationFn: () => bakeryApi.cancelPurchase(purchase.id),
    onSuccess: () => {
      onCancelled();
      finish();
    },
  });
  return (
    <EditorPanel
      title={text.receiveTitle}
      description={findById(catalog.suppliers, purchase.supplierId).name}
      saveLabel={text.confirmArrival}
      savesUnchanged
      onSave={async () => {
        await bakeryApi.receivePurchase({
          purchaseId: purchase.id,
          items: purchase.items.map(({ ingredientId, packs }) => ({
            ingredientId,
            packs: changes[ingredientId] ?? packs,
          })),
        });
        onReceived();
      }}
    >
      <p className="border-b border-line-soft pb-3 text-soft">{text.arrivalNote}</p>
      <ul>
        {purchase.items.map(({ ingredientId, packs: orderedPacks }) => {
          const { name, packKind } = findById(catalog.ingredients, ingredientId);
          const packs = changes[ingredientId] ?? orderedPacks;
          return (
            <QuantityRow
              key={ingredientId}
              name={name}
              note={text.ordered(messages.packs(packKind, orderedPacks, format.units(orderedPacks)))}
              label={text.packsLabel(name)}
              value={packs}
              step={1}
              maximum={MAX_UNITS}
              isEdited={packs !== orderedPacks}
              onChange={(typed) => change(ingredientId, typed, orderedPacks)}
            />
          );
        })}
      </ul>
      <Button variant="link" focusableWhenDisabled disabled={cancel.isPending} onClick={() => cancel.mutate()}>
        {text.cancelPurchase}
      </Button>
    </EditorPanel>
  );
}
