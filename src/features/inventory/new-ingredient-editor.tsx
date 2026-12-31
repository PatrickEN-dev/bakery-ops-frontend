import { useState } from "react";
import { bakeryApi } from "@/api/client";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { IngredientFields } from "@/components/side-panel/ingredient-fields";
import { blankIngredient, creationOf, type NewIngredient } from "@/components/side-panel/new-ingredient";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Catalog } from "@/domain/catalog";
import { problemOfIngredient, problemOfSupplier } from "@/domain/catalog-problems";
import type { ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { allergensIn, ingredientFields, ingredientIn, textOfAllergens } from "./ingredient-draft";
import { NEW_SUPPLIER, supplierFields, supplierIn } from "./supplier-draft";

type NewIngredientEditorProps = {
  catalog: Pick<Catalog, "ingredients" | "suppliers">;
  run: Pick<ProductionRun, "productionDate">;
  onSaved: (change: SavedCatalogChange) => void;
};

export function NewIngredientEditor({ catalog, run, onSaved }: NewIngredientEditorProps) {
  const { language, messages } = useLocalization();
  const text = messages.storeroom.ingredient;
  const { changes, texts, change, changeText } = usePanel();
  const [blank] = useState(() => blankIngredient(catalog.suppliers));
  const [showsProblem, setShowsProblem] = useState(false);
  const { supplier, saved: savedSupplier } = supplierIn({ changes, texts }, blank, catalog.suppliers);
  const ingredient: NewIngredient = {
    ...ingredientIn({ changes, texts }, blank),
    supplierId: supplier.id,
    allergens: allergensIn(texts[ingredientFields.allergens] ?? "") ?? undefined,
  };

  const problem = showsProblem
    ? problemOfIngredient(
        ingredient,
        catalog.ingredients.map(({ name }) => name),
      )
    : null;
  const isNameMissing = problem === "no-name" || problem === "name-taken";
  const supplierProblem =
    showsProblem && !isNameMissing && !savedSupplier ? problemOfSupplier(supplier, catalog.suppliers) : null;
  const problemOf = (field: "name" | "weight" | "price") => {
    if (!problem || supplierProblem) return undefined;
    const missingField = isNameMissing ? "name" : problem === "no-weight" ? "weight" : "price";
    return field === missingField ? text.problems[problem] : undefined;
  };

  function keep({ name, packKind, packGrams, packPriceCents, supplierId, allergens }: NewIngredient) {
    changeText(ingredientFields.name, name, blank.name);
    changeText(ingredientFields.packKind, packKind, blank.packKind);
    changeText(ingredientFields.allergens, textOfAllergens(allergens ?? null), "");
    changeText(supplierFields.id, supplierId, blank.supplierId);
    change(ingredientFields.packWeight, packGrams, blank.packGrams);
    change(ingredientFields.packPrice, packPriceCents, blank.packPriceCents);
  }

  async function save() {
    const stored = await bakeryApi.changeCatalog({
      productionDate: run.productionDate,
      language,
      ...creationOf([ingredient]),
      suppliers: savedSupplier ? [] : [{ before: null, after: { ...supplier, name: supplier.name.trim() } }],
    });
    onSaved({ text: text.created(ingredient.name.trim()), change: stored });
  }

  return (
    <EditorPanel
      title={messages.products.newIngredient}
      saveLabel={text.create}
      savesUnchanged
      savedItem={ingredient.id}
      onSubmit={() => setShowsProblem(true)}
      onSave={save}
    >
      <div className="grid gap-3 pt-1">
        <IngredientFields
          ingredient={ingredient}
          supplier={supplier}
          suppliers={catalog.suppliers}
          newSupplierId={NEW_SUPPLIER}
          namesSupplier={savedSupplier === null}
          problemOf={problemOf}
          supplierProblemOf={(field) =>
            supplierProblem && (supplierProblem === "no-days") === (field === "days")
              ? messages.supplierForm.problems[supplierProblem]
              : undefined
          }
          onChange={keep}
          onSupplierChange={({ name, leadDays }) => {
            changeText(supplierFields.name(supplier.id), name, "");
            change(supplierFields.days(supplier.id), leadDays, 0);
          }}
        />
      </div>
    </EditorPanel>
  );
}
