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
  const soldCount = catalog.ingredients.filter(({ supplierId }) => supplierId === supplier.id).length;

  if (!isOpen) {
    return (
      <div className="flex min-h-15 items-center justify-between gap-4 border-t border-line-soft py-2">
        <p>
          <span className="block text-note text-soft">{text.boughtFrom}</span>
          <span className="font-medium">{supplier.name}</span>
          <span className="block text-note text-soft">
            {text.deliversIn(supplier.leadDays, format.units(supplier.leadDays))}
          </span>
        </p>
        <Button variant="quiet" aria-label={text.changeSupplier(supplier.name)} onClick={() => setIsOpen(true)}>
          {messages.rowActions.change}
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-3 border-t border-line-soft pt-3">
      <SupplierFields
        label={text.boughtFrom}
        suppliers={catalog.suppliers}
        newId={NEW_SUPPLIER}
        supplier={supplier}
        savedId={ingredient.supplierId}
        savedDays={saved?.leadDays}
        daysNote={saved && soldCount > 1 ? text.alsoFor(soldCount) : undefined}
        isNaming={saved === null}
        startsFocused
        problemOf={(field) =>
          problem && (problem === "no-days") === (field === "days") ? text.problems[problem] : undefined
        }
        onChoose={(id) => changeText(supplierFields.id, id, ingredient.supplierId)}
        onNameChange={(typed) => changeText(supplierFields.name, typed, "")}
        onDaysChange={(days, isRefused) =>
          change(supplierFields.days(supplier.id), days, saved?.leadDays ?? 0, isRefused)
        }
      />
    </div>
  );
}
