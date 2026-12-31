import { Trash2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/button";
import { IngredientFields } from "@/components/side-panel/ingredient-fields";
import type { NewIngredient } from "@/components/side-panel/new-ingredient";
import { NumberRow } from "@/components/side-panel/number-row";
import { findById, type Supplier } from "@/domain/catalog";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { newItemField } from "./describe-missing-field";
import { productFields } from "./product-draft";

type NewIngredientFieldsProps = {
  ingredient: NewIngredient;
  suppliers: readonly Supplier[];
  namesSupplier: boolean;
  grams: number;
  problemOf: (field: string) => string | undefined;
  onChange: (ingredient: NewIngredient) => void;
  onSupplierChange: (supplier: Supplier) => void;
  onGramsChange: (grams: number, isRefused?: boolean) => void;
  onRemove: () => void;
};

export function NewIngredientFields({
  ingredient,
  suppliers,
  namesSupplier,
  grams,
  problemOf,
  onChange,
  onSupplierChange,
  onGramsChange,
  onRemove,
}: NewIngredientFieldsProps) {
  const text = useLocalization().messages.products;
  const titleId = useId();
  const { id, name, supplierId } = ingredient;
  const newId = `new-supplier/${id}`;
  const canBeChosen = (supplier: Supplier) =>
    supplier.id !== newId && (supplier.name !== "" || supplier.id === supplierId);
  return (
    <li>
      <fieldset aria-labelledby={titleId} className="grid gap-3 px-3 pb-3">
        <div className="-mr-3 flex items-center justify-between gap-4 pt-1">
          <span id={titleId} className="font-semibold">
            {text.newIngredient}
          </span>
          <Button variant="icon" aria-label={text.remove(name || text.newIngredient)} onClick={onRemove}>
            <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
          </Button>
        </div>
        <IngredientFields
          ingredient={ingredient}
          supplier={findById(suppliers, supplierId)}
          suppliers={suppliers.filter(canBeChosen)}
          newSupplierId={newId}
          namesSupplier={namesSupplier}
          problemOf={(field) => problemOf(newItemField(id, field))}
          supplierProblemOf={(field) => problemOf(newItemField(supplierId, field))}
          onChange={onChange}
          onSupplierChange={onSupplierChange}
        >
          <NumberRow
            kind="recipeGrams"
            name={text.newAmount}
            label={text.newAmount}
            value={grams}
            maximum={MAX_STOCK_GRAMS}
            problem={problemOf(productFields.amount(id))}
            onChange={onGramsChange}
          />
        </IngredientFields>
      </fieldset>
    </li>
  );
}
