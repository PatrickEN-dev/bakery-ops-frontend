import { useState } from "react";
import { ShowAllButton } from "@/components/show-all-button";
import { usesIngredient, type Product } from "@/domain/catalog";
import { useLocalization } from "@/i18n/localization-provider";

type ProductsWithIngredientProps = { products: readonly Product[]; ingredientId: string };

export function ProductsWithIngredient({ products, ingredientId }: ProductsWithIngredientProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const [isOpen, setIsOpen] = useState(false);
  const madeWithIt = products.filter((product) => usesIngredient(product, ingredientId));
  const [first] = madeWithIt;
  if (!first) return null;
  const gramsIn = ({ recipe }: Product) => recipe.items.find((item) => item.ingredientId === ingredientId)?.grams ?? 0;
  return (
    <>
      <ShowAllButton
        isOpen={isOpen}
        label={madeWithIt.length > 1 ? text.changesCostOfMany(madeWithIt.length) : text.changesCostOf(first.name)}
        onToggle={() => setIsOpen(!isOpen)}
        className="text-left"
      />
      {isOpen && (
        <ul className="item-cards mt-1 mb-3 *:px-3.5">
          {madeWithIt.map((product) => (
            <li key={product.id} className="flex min-h-13 items-center justify-between gap-4 py-1.5">
              <span>
                {product.name}
                <span className="block text-note text-soft">
                  {messages.storeroom.ingredient.makes(format.units(product.recipe.yieldUnits))}
                </span>
              </span>
              <span className="font-medium whitespace-nowrap">
                {messages.kilograms(format.recipeKilograms(gramsIn(product)))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
