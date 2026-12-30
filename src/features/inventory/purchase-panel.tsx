import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/ui/button";
import { findById, type Catalog } from "@/domain/catalog";
import { purchaseCostCents, type IngredientNeed } from "@/domain/purchasing";
import type { OpenPurchase } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";

type PurchasePanelProps = {
  catalog: Catalog;
  needs: IngredientNeed[];
  openPurchases: OpenPurchase[];
};

export function PurchasePanel({ catalog, needs, openPurchases }: PurchasePanelProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const onTheWayHeading = useRef<HTMLHeadingElement>(null);
  const placePurchase = useMutation({ mutationFn: bakeryApi.placePurchase });
  const receivePurchase = useMutation({ mutationFn: bakeryApi.receivePurchase });
  const isSaving = placePurchase.isPending || receivePurchase.isPending;

  const purchases = catalog.suppliers
    .map((supplier) => ({
      supplier,
      needs: needs.filter(
        ({ ingredient, packsToBuy }) => ingredient.supplierId === supplier.id && packsToBuy > 0,
      ),
    }))
    .filter((purchase) => purchase.needs.length > 0);

  const describePacks = (ingredientId: string, packs: number) => {
    const { packKind, packGrams } = findById(catalog.ingredients, ingredientId);
    return messages.packSize(
      messages.packs(packKind, packs, format.units(packs)),
      format.recipeKilograms(packGrams),
    );
  };

  return (
    <>
      <section aria-labelledby="to-buy">
        <h2 id="to-buy" className="text-section font-bold">
          {text.toBuyTitle}
        </h2>
        {purchases.length === 0 && <p className="mt-2 text-ink-soft">{text.nothingToBuy}</p>}
        {purchases.map(({ supplier, needs: supplierNeeds }) => (
          <div key={supplier.id} className="mt-3 pb-3">
            <h3 className="font-semibold">{supplier.name}</h3>
            <ul>
              {supplierNeeds.map((need) => (
                <li key={need.ingredient.id} className="flex justify-between gap-4 py-1">
                  <span>
                    {need.ingredient.name}
                    <span className="block text-ink-soft">
                      {describePacks(need.ingredient.id, need.packsToBuy)}
                    </span>
                  </span>
                  <span>{format.price(purchaseCostCents([need]))}</span>
                </li>
              ))}
            </ul>
            <Button
              className="mt-3"
              disabled={isSaving}
              aria-label={text.placePurchaseLabel(supplier.name)}
              onClick={() =>
                placePurchase.mutate(
                  supplierNeeds.map(({ ingredient, packsToBuy }) => ({
                    ingredientId: ingredient.id,
                    packs: packsToBuy,
                  })),
                  { onSuccess: () => onTheWayHeading.current?.focus() },
                )
              }
            >
              {text.placePurchase}
            </Button>
          </div>
        ))}
      </section>
      <section aria-labelledby="on-the-way" className="mt-8">
        <h2 id="on-the-way" ref={onTheWayHeading} tabIndex={-1} className="text-section font-bold">
          {text.onTheWayTitle}
        </h2>
        {openPurchases.length === 0 && <p className="mt-2 text-ink-soft">{text.nothingOnTheWay}</p>}
        {openPurchases.map((purchase) => {
          const supplierNames = [
            ...new Set(
              purchase.items.map(({ ingredientId }) => {
                const { supplierId } = findById(catalog.ingredients, ingredientId);
                return findById(catalog.suppliers, supplierId).name;
              }),
            ),
          ];
          return (
            <div key={purchase.id} className="mt-3 flex items-end justify-between gap-4">
              <div>
                <h3 className="font-semibold">{format.list(supplierNames)}</h3>
                <ul>
                  {purchase.items.map(({ ingredientId, packs }) => (
                    <li key={ingredientId}>
                      {findById(catalog.ingredients, ingredientId).name}, {describePacks(ingredientId, packs)}
                    </li>
                  ))}
                </ul>
                <p className="text-note text-ink-soft">{text.placedAt(format.moment(purchase.placedAt))}</p>
              </div>
              <Button
                variant="link"
                disabled={isSaving}
                aria-label={text.receiveLabel(format.list(supplierNames))}
                onClick={() =>
                  receivePurchase.mutate(purchase.id, {
                    onSuccess: () => onTheWayHeading.current?.focus(),
                  })
                }
              >
                {text.receive}
              </Button>
            </div>
          );
        })}
      </section>
    </>
  );
}
