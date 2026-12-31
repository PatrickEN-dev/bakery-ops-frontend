import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceField } from "@/components/choice-field";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { ShowAllButton } from "@/components/show-all-button";
import { NumberRow } from "@/components/side-panel/number-row";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { PACK_KINDS, type Ingredient } from "@/domain/catalog";
import { isIngredientUsed, type CatalogUse } from "@/domain/catalog-change";
import { MAX_ITEM_NAME_LENGTH, type IngredientProblem } from "@/domain/catalog-problems";
import { isOnTheWay, MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { ingredientFields } from "./ingredient-draft";

type NameAndPackProps = {
  saved: Ingredient;
  edited: Ingredient;
  problem: IngredientProblem | null;
  use: CatalogUse;
  onDeleted: (change: SavedCatalogChange) => void;
};

export function NameAndPack({ saved, edited, problem, use, onDeleted }: NameAndPackProps) {
  const { messages, format } = useLocalization();
  const text = messages.storeroom.ingredient;
  const { products: fieldText } = messages;
  const { change, changeText } = usePanel();
  const [isOpen, setIsOpen] = useState(false);
  const isShown = isOpen || problem !== null;
  return (
    <div>
      <ShowAllButton isOpen={isShown} label={text.nameAndPack} onToggle={() => setIsOpen(!isOpen)} />
      {isShown && (
        <div className="grid gap-3 pt-1 pb-3">
          <TextField
            label={fieldText.name}
            value={edited.name}
            maxLength={MAX_ITEM_NAME_LENGTH}
            isEdited={edited.name !== saved.name}
            problem={problem && problem !== "no-weight" ? text.problems[problem] : undefined}
            onChange={(typed) => changeText(ingredientFields.name, typed, saved.name)}
          />
          <ChoiceField
            label={text.packKind}
            options={PACK_KINDS.map((kind) => ({ value: kind, label: fieldText.packKinds[kind] }))}
            value={edited.packKind}
            isEdited={edited.packKind !== saved.packKind}
            onChange={(kind) => changeText(ingredientFields.packKind, kind, saved.packKind)}
          />
          {isOnTheWay(saved.id, use.stock.openPurchases) ? (
            <p className="text-soft">{text.waitsForPurchase}</p>
          ) : (
            <NumberRow
              kind="recipeGrams"
              name={fieldText.packWeight}
              label={fieldText.packWeight}
              value={edited.packGrams}
              savedValue={saved.packGrams}
              savedText={format.recipeKilograms(saved.packGrams)}
              maximum={MAX_STOCK_GRAMS}
              problem={problem === "no-weight" ? text.problems[problem] : undefined}
              onChange={(typed, isRefused) => change(ingredientFields.packWeight, typed, saved.packGrams, isRefused)}
            />
          )}
          {isIngredientUsed(use, saved.id) ? (
            <p className="text-soft">{text.inUse}</p>
          ) : (
            <DeleteIngredient ingredient={saved} use={use} onDeleted={onDeleted} />
          )}
        </div>
      )}
    </div>
  );
}

type DeleteIngredientProps = {
  ingredient: Ingredient;
  use: CatalogUse;
  onDeleted: (change: SavedCatalogChange) => void;
};

function DeleteIngredient({ ingredient, use, onDeleted }: DeleteIngredientProps) {
  const { language, messages } = useLocalization();
  const text = messages.storeroom.ingredient;
  const { finish } = usePanel();
  const deletion = useMutation({
    mutationFn: async () => {
      const { productionDate } = use.run;
      const change = await bakeryApi.changeCatalog({
        productionDate,
        language,
        ingredients: [{ before: ingredient, after: null }],
      });
      onDeleted({ text: text.deleted(ingredient.name), change });
    },
    onSuccess: finish,
  });
  return <RemoveButton label={text.delete} isRemoving={deletion.isPending} onRemove={deletion.mutate} />;
}
