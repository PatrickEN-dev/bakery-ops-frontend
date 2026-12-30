import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { Panel } from "@/components/panel";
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
  const focusOnTheWay = () => onTheWayHeading.current?.focus();
  const placePurchase = useMutation({ mutationFn: bakeryApi.placePurchase, onSuccess: focusOnTheWay });
  const receivePurchase = useMutation({ mutationFn: bakeryApi.receivePurchase, onSuccess: focusOnTheWay });
  const isSaving = placePurchase.isPending || receivePurchase.isPending;

  const suggestions = catalog.suppliers
    .map((supplier) => ({
      supplier,
      needs: needs.filter(
        ({ ingredient, packsToBuy }) => ingredient.supplierId === supplier.id && packsToBuy > 0,
      ),
    }))
    .filter((suggestion) => suggestion.needs.length > 0);

  const describePacks = (ingredientId: string, packs: number) => {
    const { packKind, packGrams } = findById(catalog.ingredients, ingredientId);
    return messages.packSize(
      messages.packs(packKind, packs, format.units(packs)),
      format.recipeKilograms(packGrams),
    );
  };

  return (
    <Panel
      aria-label={text.purchasesLabel}
      className="max-desk:sheet:grid max-desk:sheet:grid-cols-2 desk:sticky desk:top-6"
    >
      <section aria-labelledby="to-buy" className="p-4">
        <h2 id="to-buy" className="text-section font-semibold">
          {text.toBuyTitle}
        </h2>
        {suggestions.length === 0 && <p className="mt-1 text-soft">{text.nothingToBuy}</p>}
        {suggestions.map(({ supplier, needs: supplierNeeds }) => (
          <div key={supplier.id} className="mt-3">
            <h3 className="font-semibold">{supplier.name}</h3>
            <ul>
              {supplierNeeds.map((need) => (
                <li key={need.ingredient.id} className="mt-1 flex justify-between gap-4">
                  <span>
                    {need.ingredient.name}
                    <small className="block text-note text-soft">
                      {describePacks(need.ingredient.id, need.packsToBuy)}
                    </small>
                  </span>
                  {format.price(purchaseCostCents([need]))}
                </li>
              ))}
            </ul>
            <Button
              className="mt-3 w-full"
              disabled={isSaving}
              aria-label={text.placePurchaseLabel(supplier.name)}
              onClick={() =>
                placePurchase.mutate({
                  supplierId: supplier.id,
                  items: supplierNeeds.map(({ ingredient, packsToBuy }) => ({
                    ingredientId: ingredient.id,
                    packs: packsToBuy,
                  })),
                })
              }
            >
              {text.placePurchase}
            </Button>
          </div>
        ))}
      </section>
      <section
        aria-labelledby="on-the-way"
        className="border-t border-line p-4 max-desk:sheet:border-t-0 max-desk:sheet:border-l"
      >
        <h2 id="on-the-way" ref={onTheWayHeading} tabIndex={-1} className="text-section font-semibold outline-none">
          {text.onTheWayTitle}
        </h2>
        {openPurchases.length === 0 && <p className="mt-1 text-soft">{text.nothingOnTheWay}</p>}
        {openPurchases.map((purchase) => {
          const supplier = findById(catalog.suppliers, purchase.supplierId);
          return (
            <div key={purchase.id} className="mt-3">
              <h3 className="font-semibold">{supplier.name}</h3>
              <ul>
                {purchase.items.map(({ ingredientId, packs }) => (
                  <li key={ingredientId} className="mt-1">
                    {findById(catalog.ingredients, ingredientId).name}
                    <small className="block text-note text-soft">{describePacks(ingredientId, packs)}</small>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-note text-soft">{text.placedAt(format.moment(purchase.placedAt))}</p>
                <Button
                  variant="secondary"
                  disabled={isSaving}
                  aria-label={text.receiveLabel(supplier.name)}
                  onClick={() => receivePurchase.mutate(purchase.id)}
                >
                  {text.receive}
                </Button>
              </div>
            </div>
          );
        })}
      </section>
    </Panel>
  );
}
