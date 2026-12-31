import { useState } from "react";
import { Button } from "@/components/button";
import { SupplierFields } from "@/components/side-panel/supplier-fields";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Catalog, Ingredient } from "@/domain/catalog";
import type { SupplierProblem } from "@/domain/catalog-problems";
import { useLocalization } from "@/i18n/localization-provider";
import { NEW_SUPPLIER, supplierFields, supplierIn } from "./supplier-draft";

type SupplierLineProps = {
  ingredient: Ingredient;
  catalog: Pick<Catalog, "ingredients" | "suppliers">;
  problem: SupplierProblem | null;
};

export function SupplierLine({ ingredient, catalog, problem }: SupplierLineProps) {
  const { messages, format } = useLocalization();
  const text = messages.supplierForm;
  const { changes, texts, change, changeText } = usePanel();
  const [isOpen, setIsOpen] = useState(false);
  const { supplier, saved } = supplierIn({ changes, texts }, ingredient, catalog.suppliers);
  const sold = catalog.ingredients.filter(({ supplierId }) => supplierId === supplier.id);
  const soldNames = format.list(sold.map(({ name }) => name.toLowerCase()));

  if (!isOpen) {
    return (
      <div className="item-card mt-1.5 flex min-h-15 items-center justify-between gap-4 px-3.5 py-2">
        <p>
          <span className="block text-note text-soft">{text.boughtFrom}</span>
          <span className="font-medium">{supplier.name}</span>
          <span className="block text-note text-soft">
            {text.deliversIn(supplier.leadDays, format.units(supplier.leadDays))}
          </span>
        </p>
        <Button variant="link" aria-label={text.changeSupplier(supplier.name)} onClick={() => setIsOpen(true)}>
          {messages.rowActions.change}
        </Button>
      </div>
    );
  }
  return (
    <div className="mt-4 grid gap-3">
      <SupplierFields
        label={text.boughtFrom}
        suppliers={catalog.suppliers.map((one) => (one.id === supplier.id ? supplier : one))}
        newId={NEW_SUPPLIER}
        supplier={supplier}
        savedId={ingredient.supplierId}
        saved={saved ?? undefined}
        nameHint={saved && sold.length > 1 ? messages.storeroom.supplierNamesOn(soldNames) : undefined}
        isNaming={saved === null}
        startsFocused
        problemOf={(field) =>
          problem && (problem === "no-days") === (field === "days") ? text.problems[problem] : undefined
        }
        onChoose={(id) => changeText(supplierFields.id, id, ingredient.supplierId)}
        onNameChange={(typed) => changeText(supplierFields.name(supplier.id), typed, saved?.name ?? "")}
        onDaysChange={(days, isRefused) =>
          change(supplierFields.days(supplier.id), days, saved?.leadDays ?? 0, isRefused)
        }
      />
    </div>
  );
}
