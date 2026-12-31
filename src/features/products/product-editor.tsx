import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { DifferenceQuestion } from "@/components/difference-question";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { ShowAllButton } from "@/components/show-all-button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { creationOf, type NewIngredient } from "@/components/side-panel/new-ingredient";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Catalog, Product, Supplier } from "@/domain/catalog";
import type { CatalogUse } from "@/domain/catalog-change";
import { doughGramsPerUnit, MAX_PRICE_CENTS, recipeCost } from "@/domain/costing";
import { MAX_MIXING_MINUTES } from "@/domain/dough";
import { MAX_SHELF_LIFE_DAYS, shelfLifeDaysOf } from "@/domain/plant";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DeleteProduct } from "./delete-product";
import { describeMissingField } from "./describe-missing-field";
import { describeUnusualChanges } from "./describe-unusual-changes";
import { NameAndKind } from "./name-and-kind";
import { newSuppliersOf } from "./new-suppliers";
import { BLANK_PRODUCT, changesRecipe, entriesOf, productFields, withEntries } from "./product-draft";
import { RecipeList } from "./recipe-list";
import { UnitResult } from "./unit-result";

type ProductEditorProps = {
  product: Product | null;
  use: CatalogUse & { catalog: Catalog };
  onSaved: (change: SavedCatalogChange) => void;
};

export function ProductEditor({ product, use, onSaved }: ProductEditorProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.products;
  const { changes, texts, seen, change, valueSeen } = usePanel();
  const [newIngredients, setNewIngredients] = useState<NewIngredient[]>([]);
  const [typedSuppliers, setTypedSuppliers] = useState<Supplier[]>([]);
  const [isNaming, setIsNaming] = useState(false);
  const [refusedField, setRefusedField] = useState<string | null>(null);
  const [newId] = useState(() => crypto.randomUUID());
  const { catalog, run, plant } = use;
  const isNew = product === null;
  const saved = product ?? BLANK_PRODUCT;
  const edited = withEntries(saved, { changes, texts });
  const { bakedGrams, salePriceCents, recipe } = edited;
  const savedEntries = entriesOf(saved);
  const savedDays = shelfLifeDaysOf(plant, edited);
  const shelfLifeDays = changes[productFields.shelfLife] ?? savedDays;
  const savedMinutes = saved.recipe.mixingMinutes ?? 0;
  const mixingMinutes = recipe.mixingMinutes ?? 0;
  const newSuppliers = newSuppliersOf(newIngredients, catalog.suppliers, typedSuppliers);

  const missing = describeMissingField(localization, edited, newIngredients, newSuppliers, catalog);
  const isNameMissing = missing?.field === productFields.name;
  const problemOf = (field: string) =>
    missing && missing.field === field && field === refusedField ? missing.text : undefined;
  const isPriced =
    recipe.items.length > 0 &&
    newIngredients.every(({ packGrams, packPriceCents }) => packGrams > 0 && packPriceCents > 0);
  const cost = isPriced ? recipeCost(edited, [...catalog.ingredients, ...newIngredients]) : null;
  const doughGrams = doughGramsPerUnit(recipe);
  const unusualChanges = product ? describeUnusualChanges(localization, product, edited) : [];
  const wasPickedBefore =
    product !== null &&
    changesRecipe(changes) &&
    run.stage !== "open" &&
    run.recipes.some(({ productId }) => productId === product.id);

  async function save() {
    const after = { ...edited, id: product?.id ?? newId };
    const { shelfLife } = productFields;
    const daysBefore = after.id in plant.shelfLifeDays ? valueSeen(shelfLife, savedDays) : null;
    const change = await bakeryApi.changeCatalog({
      productionDate: run.productionDate,
      language,
      product: { before: product && withEntries(product, seen), after },
      ...creationOf(newIngredients),
      shelfLives: shelfLife in changes ? [{ productId: after.id, before: daysBefore, after: shelfLifeDays }] : [],
      suppliers: newSuppliers.map((supplier) => ({
        before: null,
        after: { ...supplier, name: supplier.name.trim() },
      })),
    });
    onSaved({ text: isNew ? text.created(after.name) : text.saved(after.name), change });
  }

  const nameAndKind = (
    <NameAndKind saved={saved} edited={edited} isNew={isNew} problem={problemOf(productFields.name)} />
  );
  return (
    <EditorPanel
      title={product?.name ?? text.newProduct}
      description={
        product &&
        text.batchOf(
          product.recipe.yieldUnits,
          format.units(product.recipe.yieldUnits),
          format.units(product.bakedGrams),
        )
      }
      saveLabel={isNew ? text.create : text.save}
      warning={
        missing === null && doughGrams < bakedGrams
          ? text.lightDough(format.units(Math.floor(doughGrams)), format.units(bakedGrams))
          : undefined
      }
      note={wasPickedBefore ? text.pickedBefore(format.weekdayInSentence(run.productionDate)) : undefined}
      savedValues={{ ...savedEntries.changes, [productFields.shelfLife]: savedDays }}
      savedTexts={savedEntries.texts}
      savedItem={product?.id ?? newId}
      onSubmit={() => setRefusedField(missing?.field ?? null)}
      question={
        unusualChanges.length > 0
          ? (answers) => (
              <DifferenceQuestion
                description={edited.name}
                differences={unusualChanges}
                confirmLabel={messages.returns.itIsRight}
                onConfirm={() => answers.save(save)}
                onGoBack={answers.goBack}
              />
            )
          : undefined
      }
      onSave={save}
    >
      {isNew && nameAndKind}
      <NumberRow
        kind="cents"
        name={text.salePrice}
        label={text.salePrice}
        value={salePriceCents}
        savedValue={product?.salePriceCents}
        savedText={format.priceInput(saved.salePriceCents)}
        maximum={MAX_PRICE_CENTS}
        problem={problemOf(productFields.salePrice)}
        onChange={(cents, isRefused) => change(productFields.salePrice, cents, saved.salePriceCents, isRefused)}
      />
      <UnitResult
        salePriceCents={salePriceCents}
        unitCostCents={cost && recipe.yieldUnits > 0 ? cost.unitCostCents : null}
        savedUnitCostCents={product && recipeCost(product, catalog.ingredients).unitCostCents}
      />
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-semibold">{text.recipe}</h3>
        {cost && <p className="text-soft">{text.batchCost(format.price(cost.batchCostCents))}</p>}
      </div>
      <RecipeList
        saved={saved}
        edited={edited}
        isNew={isNew}
        catalog={catalog}
        newIngredients={newIngredients}
        onNewIngredientsChange={setNewIngredients}
        newSuppliers={newSuppliers}
        onNewSupplierChange={(supplier) =>
          setTypedSuppliers([...typedSuppliers.filter(({ id }) => id !== supplier.id), supplier])
        }
        problemOf={problemOf}
      />
      <div className="mt-2 grid gap-1.5">
        <NumberRow
          kind="units"
          name={text.yield}
          label={text.yield}
          value={recipe.yieldUnits}
          savedValue={product?.recipe.yieldUnits}
          savedText={format.units(saved.recipe.yieldUnits)}
          maximum={MAX_UNITS}
          problem={problemOf(productFields.yieldUnits)}
          onChange={(units, isRefused) => change(productFields.yieldUnits, units, saved.recipe.yieldUnits, isRefused)}
        />
        <NumberRow
          kind="units"
          name={text.unitWeight}
          label={text.unitWeight}
          value={bakedGrams}
          savedValue={product?.bakedGrams}
          savedText={format.units(saved.bakedGrams)}
          maximum={MAX_UNITS}
          problem={problemOf(productFields.bakedGrams)}
          onChange={(grams, isRefused) => change(productFields.bakedGrams, grams, saved.bakedGrams, isRefused)}
        />
        <NumberRow
          kind="days"
          name={messages.storeroom.recipe.keeps}
          label={messages.storeroom.recipe.keeps}
          value={shelfLifeDays}
          savedValue={isNew ? undefined : savedDays}
          savedText={format.units(savedDays)}
          maximum={MAX_SHELF_LIFE_DAYS}
          onChange={(days, isRefused) => change(productFields.shelfLife, days, savedDays, isRefused)}
        />
        <NumberRow
          kind="units"
          name={messages.storeroom.recipe.mixing}
          label={messages.storeroom.recipe.mixing}
          value={mixingMinutes}
          savedValue={isNew ? undefined : savedMinutes}
          savedText={format.units(savedMinutes)}
          maximum={MAX_MIXING_MINUTES}
          onChange={(minutes, isRefused) => change(productFields.mixing, minutes, savedMinutes, isRefused)}
        />
      </div>
      {!isNew && (
        <div className="mt-2 py-1">
          <ShowAllButton
            isOpen={isNaming || isNameMissing}
            label={text.nameAndKind}
            onToggle={() => setIsNaming(!isNaming)}
          />
          {(isNaming || isNameMissing) && nameAndKind}
        </div>
      )}
      <p className="pt-2 text-note text-soft">{text.ingredientPrices}</p>
      {product && <DeleteProduct product={product} use={use} onDeleted={onSaved} />}
    </EditorPanel>
  );
}
