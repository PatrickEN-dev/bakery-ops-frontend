import { bakeryApi } from "@/api/client";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Supplier } from "@/domain/catalog";
import { MAX_UNITS } from "@/domain/production-run";
import { purchaseCostCents, type IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

type PurchaseEditorProps = { supplier: Supplier; needs: IngredientNeed[] };

export function PurchaseEditor({ supplier, needs }: PurchaseEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const { changes, change } = usePanel();
  const chosen = needs.map((need) => ({ ...need, packsToBuy: changes[need.ingredient.id] ?? need.packsToBuy }));
  return (
    <EditorPanel
      title={text.buy}
      description={supplier.name}
      saveLabel={text.placePurchase}
      savesUnchanged
      onSave={() =>
        bakeryApi.placePurchase({
          supplierId: supplier.id,
          items: chosen
            .map(({ ingredient, packsToBuy }) => ({ ingredientId: ingredient.id, packs: packsToBuy }))
            .filter(({ packs }) => packs > 0),
        })
      }
    >
      <p role="status" className="border-b border-line-soft pb-3 text-total font-semibold">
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
                messages.packSize(
                  messages.packs(ingredient.packKind, 1, format.units(1)),
                  format.recipeKilograms(ingredient.packGrams),
                ),
                format.price(ingredient.packPriceCents),
              )}
              label={text.packsLabel(ingredient.name)}
              value={packs}
              step={1}
              maximum={MAX_UNITS}
              isEdited={packs !== suggestedPacks}
              onChange={(typed) => change(ingredient.id, typed, suggestedPacks)}
            />
          );
        })}
      </ul>
    </EditorPanel>
  );
}
