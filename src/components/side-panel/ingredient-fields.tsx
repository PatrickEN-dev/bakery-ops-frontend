import type { ReactNode } from "react";
import { PACK_KINDS, type Supplier } from "@/domain/catalog";
import { MAX_ITEM_NAME_LENGTH } from "@/domain/catalog-problems";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { ChoiceField } from "../choice-field";
import { TextField } from "../text-field";
import { AllergenSection } from "./allergen-section";
import type { NewIngredient } from "./new-ingredient";
import { NumberRow } from "./number-row";
import { SupplierFields } from "./supplier-fields";

type IngredientFieldsProps = {
  ingredient: NewIngredient;
  supplier: Supplier;
  suppliers: readonly Supplier[];
  newSupplierId: string;
  namesSupplier: boolean;
  problemOf: (field: "name" | "weight" | "price") => string | undefined;
  supplierProblemOf: (field: "name" | "days") => string | undefined;
  onChange: (ingredient: NewIngredient) => void;
  onSupplierChange: (supplier: Supplier) => void;
  children?: ReactNode;
};

export function IngredientFields({
  ingredient,
  supplier,
  suppliers,
  newSupplierId,
  namesSupplier,
  problemOf,
  supplierProblemOf,
  onChange,
  onSupplierChange,
  children,
}: IngredientFieldsProps) {
  const text = useLocalization().messages.products;
  const { name, packKind, packGrams, packPriceCents, allergens = null } = ingredient;
  return (
    <>
      <TextField
        label={text.name}
        value={name}
        maxLength={MAX_ITEM_NAME_LENGTH}
        autoFocus
        problem={problemOf("name")}
        onChange={(typed) => onChange({ ...ingredient, name: typed })}
      />
      <SupplierFields
        label={text.supplier}
        suppliers={suppliers}
        newId={newSupplierId}
        supplier={supplier}
        isNaming={namesSupplier}
        problemOf={supplierProblemOf}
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
      <div className="grid gap-1.5">
        <NumberRow
          kind="recipeGrams"
          name={text.packWeight}
          label={text.packWeight}
          value={packGrams}
          maximum={MAX_STOCK_GRAMS}
          problem={problemOf("weight")}
          onChange={(typed) => onChange({ ...ingredient, packGrams: typed })}
        />
        <NumberRow
          kind="cents"
          name={text.packPrice}
          label={text.packPrice}
          value={packPriceCents}
          maximum={MAX_PRICE_CENTS}
          problem={problemOf("price")}
          onChange={(typed) => onChange({ ...ingredient, packPriceCents: typed })}
        />
        {children}
      </div>
      <AllergenSection
        marked={allergens}
        onChange={(marked) => onChange({ ...ingredient, allergens: marked ?? undefined })}
      />
    </>
  );
}
