import { bakeryApi } from "@/api/client";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { MAX_UNITS } from "@/domain/production-run";
import { purchaseCostCents, type SuggestedPurchase } from "@/domain/purchasing";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

type PurchaseEditorProps = { purchase: SuggestedPurchase; onPlaced: (purchaseId: string) => void };

export function PurchaseEditor({ purchase, onPlaced }: PurchaseEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, change } = usePanel();
  const { supplier, needs } = purchase;
  const chosen = needs.map((need) => ({ ...need, packsToBuy: changes[need.ingredient.id] ?? need.packsToBuy }));

  async function place() {
    const purchaseId = await bakeryApi.placePurchase({
      supplierId: supplier.id,
      items: chosen
        .map(({ ingredient, packsToBuy }) => ({ ingredientId: ingredient.id, packs: packsToBuy }))
        .filter(({ packs }) => packs > 0),
    });
    onPlaced(purchaseId);
  }

  return (
    <EditorPanel
      title={text.buyWhen(describeDeadline(localization, purchase))}
      description={supplier.name}
      saveLabel={text.placePurchase}
      savesUnchanged
      onSave={place}
    >
      <p role="status" className="border-b border-line-soft pb-3 text-total">
        {format.price(purchaseCostCents(chosen))}
      </p>
      <ul>
        {needs.map(({ ingredient, packsToBuy: suggestedPacks }, index) => {
          const packs = chosen[index]?.packsToBuy ?? suggestedPacks;
          return (
            <QuantityRow
              key={ingredient.id}
              name={ingredient.name}
              note={text.packAndPrice(
                describePacks(localization, ingredient, 1),
                format.price(ingredient.packPriceCents),
              )}
              label={text.packsLabel(ingredient.name)}
              value={packs}
              step={1}
              maximum={MAX_UNITS}
              isEdited={packs !== suggestedPacks}
              onChange={(typed, isRefused) => change(ingredient.id, typed, suggestedPacks, isRefused)}
            />
          );
        })}
      </ul>
    </EditorPanel>
  );
}
