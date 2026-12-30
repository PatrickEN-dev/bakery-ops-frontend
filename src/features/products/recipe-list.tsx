import { Plus, Trash2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, PACK_KINDS, type Catalog, type Ingredient, type Product } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { useLocalization } from "@/i18n/localization-provider";
import { ADD_INGREDIENT } from "./describe-missing-field";
import { NewIngredientFields } from "./new-ingredient-fields";
import { productFields } from "./product-draft";
import { RecipeRow } from "./recipe-row";

const bringIntoView = (list: HTMLElement | null) => list?.scrollIntoView({ block: "nearest" });

type RecipeListProps = {
  saved: Product;
  edited: Product;
  isNew: boolean;
  catalog: Catalog;
  newIngredients: Ingredient[];
  onNewIngredientsChange: (ingredients: Ingredient[]) => void;
};

export function RecipeList({ saved, edited, isNew, catalog, newIngredients, onNewIngredientsChange }: RecipeListProps) {
  const { messages, format } = useLocalization();
  const text = messages.products;
  const { change } = usePanel();
  const [isAdding, setIsAdding] = useState(false);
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
    setIsAdding(false);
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
                suppliers={catalog.suppliers}
                grams={grams ?? 0}
                onChange={(changed) =>
                  onNewIngredientsChange(newIngredients.map((one) => (one.id === id ? changed : one)))
                }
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
              id={amountKey}
              name={name}
              cost={format.price(ingredientCostCents(ingredient, grams ?? 0))}
              grams={grams ?? 0}
              savedGrams={savedGrams}
              replacement={isTakenOut ? text.removed(name) : undefined}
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
          id={productFields.water}
          name={text.water}
          grams={edited.recipe.waterGrams}
          savedGrams={isNew ? null : saved.recipe.waterGrams}
          onChange={(grams, isRefused) => change(productFields.water, grams, saved.recipe.waterGrams, isRefused)}
        />
      </ul>
      <div id={ADD_INGREDIENT}>
        <Button ref={addButton} variant="quiet" aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)}>
          <Plus aria-hidden="true" className="size-4.5" />
          {text.addIngredient}
        </Button>
      </div>
      {isAdding && (
        <ul ref={bringIntoView} aria-label={text.addIngredient} className="flex flex-wrap gap-2 pt-1 pb-3">
          {ingredientsToAdd.map(({ id, name }) => (
            <li key={id}>
              <Button variant="secondary" onClick={() => add(id)}>
                {name}
              </Button>
            </li>
          ))}
          <li>
            <Button variant="secondary" onClick={addNew}>
              <Plus aria-hidden="true" className="mr-1.5 size-4.5" />
              {text.newIngredient}
            </Button>
          </li>
        </ul>
      )}
    </>
  );
}
