import { Trash2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/button";
import { ChoiceField } from "@/components/choice-field";
import { NumberRow } from "@/components/side-panel/number-row";
import { TextField } from "@/components/text-field";
import { PACK_KINDS, type Ingredient, type Supplier } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { newIngredientField } from "./describe-missing-field";
import { MAX_ITEM_NAME_LENGTH, productFields } from "./product-draft";

type NewIngredientFieldsProps = {
  ingredient: Ingredient;
  suppliers: readonly Supplier[];
  grams: number;
  onChange: (ingredient: Ingredient) => void;
  onGramsChange: (grams: number, isRefused?: boolean) => void;
  onRemove: () => void;
};

export function NewIngredientFields({
  ingredient,
  suppliers,
  grams,
  onChange,
  onGramsChange,
  onRemove,
}: NewIngredientFieldsProps) {
  const { messages } = useLocalization();
  const text = messages.products;
  const titleId = useId();
  const { id, name, supplierId, packKind, packGrams, packPriceCents } = ingredient;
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
        <div id={newIngredientField(id, "name")}>
          <TextField
            label={text.name}
            value={name}
            maxLength={MAX_ITEM_NAME_LENGTH}
            autoFocus
            onChange={(typed) => onChange({ ...ingredient, name: typed })}
          />
        </div>
        <ChoiceField
          label={text.supplier}
          options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))}
          value={supplierId}
          onChange={(chosen) => onChange({ ...ingredient, supplierId: chosen })}
        />
        <ChoiceField
          label={text.pack}
          options={PACK_KINDS.map((kind) => ({ value: kind, label: text.packKinds[kind] }))}
          value={packKind}
          onChange={(chosen) => onChange({ ...ingredient, packKind: chosen })}
        />
        <div className="divide-y divide-line-soft">
          <div id={newIngredientField(id, "weight")}>
            <NumberRow
              kind="recipeGrams"
              name={text.packWeight}
              label={text.packWeight}
              value={packGrams}
              maximum={MAX_STOCK_GRAMS}
              onChange={(typed) => onChange({ ...ingredient, packGrams: typed })}
            />
          </div>
          <div id={newIngredientField(id, "price")}>
            <NumberRow
              kind="cents"
              name={text.packPrice}
              label={text.packPrice}
              value={packPriceCents}
              maximum={MAX_PRICE_CENTS}
              onChange={(typed) => onChange({ ...ingredient, packPriceCents: typed })}
            />
          </div>
          <div id={productFields.amount(id)}>
            <NumberRow
              kind="recipeGrams"
              name={text.newAmount}
              label={text.newAmount}
              value={grams}
              maximum={MAX_STOCK_GRAMS}
              onChange={onGramsChange}
            />
          </div>
        </div>
      </fieldset>
    </li>
  );
}
