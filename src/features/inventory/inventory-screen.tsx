"use client";

import { useIngredientNeeds } from "@/api/use-ingredient-needs";
import { useLocalization } from "@/i18n/localization-provider";
import { MovementTable } from "./movement-table";
import { PurchasePanel } from "./purchase-panel";
import { StockTable } from "./stock-table";

export function InventoryScreen() {
  const { messages } = useLocalization();
  const { catalog, stock, needs } = useIngredientNeeds();
  return (
    <>
      <p className="mb-3 px-4 text-soft sheet:mb-4 sheet:px-0">{messages.inventory.rule}</p>
      <div className="grid items-start gap-4 desk:grid-cols-[minmax(0,1fr)_18rem] desk:gap-6">
        <div className="desk:order-last desk:h-full">
          <PurchasePanel catalog={catalog} needs={needs} openPurchases={stock.openPurchases} />
        </div>
        <div className="grid min-w-0 gap-4 sheet:gap-6">
          <StockTable needs={needs} />
          <MovementTable catalog={catalog} movements={stock.movements} />
        </div>
      </div>
    </>
  );
}
