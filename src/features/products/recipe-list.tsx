import { Trash2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/button";
import { ItemPicker } from "@/components/side-panel/item-picker";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, PACK_KINDS, type Catalog, type Ingredient, type Product, type Supplier } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { useLocalization } from "@/i18n/localization-provider";
import { ADD_INGREDIENT } from "./describe-missing-field";
import { NewIngredientFields } from "./new-ingredient-fields";
import { productFields } from "./product-draft";
import { RecipeRow } from "./recipe-row";

type RecipeListProps = {
  saved: Product;
  edited: Product;
  isNew: boolean;
  catalog: Catalog;
  newIngredients: Ingredient[];
  onNewIngredientsChange: (ingredients: Ingredient[]) => void;
  newSuppliers: Supplier[];
  onNewSupplierChange: (supplier: Supplier) => void;
  problemOf: (field: string) => string | undefined;
};

export function RecipeList({
  saved,
  edited,
  isNew,
  catalog,
  newIngredients,
  onNewIngredientsChange,
  newSuppliers,
  onNewSupplierChange,
  problemOf,
}: RecipeListProps) {
  const { messages, format } = useLocalization();
  const text = messages.products;
  const { change } = usePanel();
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const amountIn = (product: Product, id: string) =>
    product.recipe.items.find(({ ingredientId }) => ingredientId === id)?.grams ?? null;
  const ids = new Set([...saved.recipe.items, ...edited.recipe.items].map(({ ingredientId }) => ingredientId));
  const rows = Array.from(ids, (id) => ({ id, grams: amountIn(edited, id), savedGrams: amountIn(saved, id) }));
  const ingredientsToAdd = catalog.ingredients.filter(({ id }) => !ids.has(id));

  function add(id: string) {
    change(productFields.amount(id), 0, null);
    setLastAddedId(id);
  }

  function addNew() {
    const id = crypto.randomUUID();
    const supplierId = catalog.suppliers[0]?.id ?? "";
    const ingredient = { id, name: "", supplierId, packKind: PACK_KINDS[0], packGrams: 0, packPriceCents: 0 };
    onNewIngredientsChange([...newIngredients, ingredient]);
    add(id);
  }

  function takeOut(id: string) {
    const savedGrams = amountIn(saved, id);
    change(productFields.amount(id), null, savedGrams);
    onNewIngredientsChange(newIngredients.filter((ingredient) => ingredient.id !== id));
    if (savedGrams === null) addButton.current?.focus();
  }

  return (
    <>
      <ul className="divide-y divide-line-soft border-b border-line-soft">
        {rows.map(({ id, grams, savedGrams }) => {
          const amountKey = productFields.amount(id);
          const changeGrams = (typed: number, isRefused?: boolean) => change(amountKey, typed, savedGrams, isRefused);
          const newIngredient = newIngredients.find((ingredient) => ingredient.id === id);
          if (newIngredient) {
            return (
              <NewIngredientFields
                key={id}
                ingredient={newIngredient}
                suppliers={[...catalog.suppliers, ...newSuppliers]}
                namesSupplier={
                  newSuppliers.some((supplier) => supplier.id === newIngredient.supplierId) &&
                  newIngredients.find(({ supplierId }) => supplierId === newIngredient.supplierId) === newIngredient
                }
                grams={grams ?? 0}
                problemOf={problemOf}
                onChange={(changed) =>
                  onNewIngredientsChange(newIngredients.map((one) => (one.id === id ? changed : one)))
                }
                onSupplierChange={onNewSupplierChange}
                onGramsChange={changeGrams}
                onRemove={() => takeOut(id)}
              />
            );
          }
          const ingredient = findById(catalog.ingredients, id);
          const { name } = ingredient;
          const isTakenOut = grams === null;
          return (
            <RecipeRow
              key={id}
              name={name}
              cost={format.price(ingredientCostCents(ingredient, grams ?? 0))}
              grams={grams ?? 0}
              savedGrams={savedGrams}
              replacement={isTakenOut ? text.removed(name) : undefined}
              problem={problemOf(amountKey)}
              startsFocused={id === lastAddedId}
              onChange={changeGrams}
              action={
                <Button
                  variant={isTakenOut ? "quiet" : "icon"}
                  aria-label={isTakenOut ? text.bringBack(name) : text.remove(name)}
                  onClick={() => (isTakenOut ? change(amountKey, savedGrams, savedGrams) : takeOut(id))}
                >
                  {isTakenOut ? (
                    <>
                      <Undo2 aria-hidden="true" className="size-4" />
                      {messages.undo}
                    </>
                  ) : (
                    <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
                  )}
                </Button>
              }
            />
          );
        })}
        <RecipeRow
          name={text.water}
          grams={edited.recipe.waterGrams}
          savedGrams={isNew ? null : saved.recipe.waterGrams}
          onChange={(grams, isRefused) => change(productFields.water, grams, saved.recipe.waterGrams, isRefused)}
        />
      </ul>
      <ItemPicker
        ref={addButton}
        label={text.addIngredient}
        items={ingredientsToAdd}
        keyOf={({ id }) => id}
        problem={problemOf(ADD_INGREDIENT)}
        newItem={{ label: text.newIngredient, onAdd: addNew }}
        onPick={({ id }) => add(id)}
      />
    </>
  );
}
