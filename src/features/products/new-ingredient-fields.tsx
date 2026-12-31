import { Trash2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/button";
import { ChoiceField } from "@/components/choice-field";
import { NumberRow } from "@/components/side-panel/number-row";
import { SupplierFields } from "@/components/side-panel/supplier-fields";
import { TextField } from "@/components/text-field";
import { findById, PACK_KINDS, type Ingredient, type Supplier } from "@/domain/catalog";
import { MAX_ITEM_NAME_LENGTH } from "@/domain/catalog-problems";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { newItemField } from "./describe-missing-field";
import { productFields } from "./product-draft";

type NewIngredientFieldsProps = {
  ingredient: Ingredient;
  suppliers: readonly Supplier[];
  namesSupplier: boolean;
  grams: number;
  problemOf: (field: string) => string | undefined;
  onChange: (ingredient: Ingredient) => void;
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
  const { messages } = useLocalization();
  const text = messages.products;
  const titleId = useId();
  const { id, name, supplierId, packKind, packGrams, packPriceCents } = ingredient;
  const newId = `new-supplier/${id}`;
  const supplier = findById(suppliers, supplierId);
  const otherSuppliers = suppliers.filter((other) => other.id !== newId);
  return (
    <li className="py-3">
      <fieldset aria-labelledby={titleId} className="grid gap-3 rounded-control bg-tint px-3 pb-1">
        <div className="-mr-3 flex items-center justify-between gap-4 pt-1">
          <span id={titleId} className="font-semibold">
            {text.newIngredient}
          </span>
          <Button variant="icon" aria-label={text.remove(name || text.newIngredient)} onClick={onRemove}>
            <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
          </Button>
        </div>
        <TextField
          label={text.name}
          value={name}
          maxLength={MAX_ITEM_NAME_LENGTH}
          autoFocus
          problem={problemOf(newItemField(id, "name"))}
          onChange={(typed) => onChange({ ...ingredient, name: typed })}
        />
        <SupplierFields
          label={text.supplier}
          suppliers={otherSuppliers.filter((other) => other.name !== "" || other.id === supplierId)}
          newId={newId}
          supplier={supplier}
          isNaming={namesSupplier}
          problemOf={(field) => problemOf(newItemField(supplierId, field))}
          onChoose={(chosen) => onChange({ ...ingredient, supplierId: chosen })}
          onNameChange={(typed) => onSupplierChange({ ...supplier, name: typed })}
          onDaysChange={(days) => onSupplierChange({ ...supplier, leadDays: days })}
        />
        <ChoiceField
          label={text.pack}
          options={PACK_KINDS.map((kind) => ({ value: kind, label: text.packKinds[kind] }))}
          value={packKind}
          onChange={(chosen) => onChange({ ...ingredient, packKind: chosen })}
        />
        <div className="divide-y divide-line-soft">
          <NumberRow
            kind="recipeGrams"
            name={text.packWeight}
            label={text.packWeight}
            value={packGrams}
            maximum={MAX_STOCK_GRAMS}
            problem={problemOf(newItemField(id, "weight"))}
            onChange={(typed) => onChange({ ...ingredient, packGrams: typed })}
          />
          <NumberRow
            kind="cents"
            name={text.packPrice}
            label={text.packPrice}
            value={packPriceCents}
            maximum={MAX_PRICE_CENTS}
            problem={problemOf(newItemField(id, "price"))}
            onChange={(typed) => onChange({ ...ingredient, packPriceCents: typed })}
          />
          <NumberRow
            kind="recipeGrams"
            name={text.newAmount}
            label={text.newAmount}
            value={grams}
            maximum={MAX_STOCK_GRAMS}
            problem={problemOf(productFields.amount(id))}
            onChange={onGramsChange}
          />
        </div>
      </fieldset>
    </li>
  );
}
