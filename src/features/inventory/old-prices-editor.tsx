import { bakeryApi } from "@/api/client";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import type { Ingredient } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { targetKey } from "@/domain/data-change";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

type OldPricesEditorProps = {
  ingredients: readonly Ingredient[];
  productionDate: IsoDate;
  onSaved: (change: SavedCatalogChange) => void;
};

const priceKey = ({ id }: Ingredient) => targetKey({ kind: "pack-prices", ingredientId: id });

export function OldPricesEditor({ ingredients, productionDate, onSaved }: OldPricesEditorProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.storeroom.prices;
  const { changes, change, valueSeen } = usePanel();

  async function save() {
    const stored = await bakeryApi.changeCatalog({
      productionDate,
      language,
      ingredients: ingredients.map((ingredient) => {
        const key = priceKey(ingredient);
        const { packPriceCents } = ingredient;
        return {
          before: { ...ingredient, packPriceCents: valueSeen(key, packPriceCents) ?? packPriceCents },
          after: { ...ingredient, packPriceCents: changes[key] ?? packPriceCents, pricedOn: undefined },
        };
      }),
    });
    onSaved({ text: text.confirmed, change: stored });
  }

  return (
    <EditorPanel
      title={text.title}
      description={text.advice}
      saveLabel={text.confirm}
      savesUnchanged
      savedValues={Object.fromEntries(
        ingredients.map((ingredient) => [priceKey(ingredient), ingredient.packPriceCents]),
      )}
      onSave={save}
    >
      <ul className="grid gap-1.5">
        {ingredients.map((ingredient) => {
          const { id, name, packKind, packGrams, packPriceCents, pricedOn } = ingredient;
          const key = priceKey(ingredient);
          const label = messages.inventory.packPrice(packKind, messages.kilograms(format.recipeKilograms(packGrams)));
          return (
            <li key={id}>
              <NumberRow
                kind="cents"
                name={name}
                note={
                  pricedOn &&
                  text.packPricedOn(describePacks(localization, ingredient, 1), format.dayAndMonth(pricedOn))
                }
                label={messages.inventory.priceLabel(label, name)}
                value={changes[key] ?? packPriceCents}
                savedValue={packPriceCents}
                savedText={format.priceInput(packPriceCents)}
                maximum={MAX_PRICE_CENTS}
                onChange={(typed, isRefused) => change(key, typed, packPriceCents, isRefused)}
              />
            </li>
          );
        })}
      </ul>
    </EditorPanel>
  );
}
