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
      <p className="px-4 pt-1 text-ink-soft sheet:px-8">{messages.inventory.rule}</p>
      <div className="grid gap-x-16 gap-y-10 px-4 pt-6 sheet:px-8 wide:grid-cols-[1fr_360px]">
        <div className="wide:order-last">
          <PurchasePanel catalog={catalog} needs={needs} openPurchases={stock.openPurchases} />
        </div>
        <StockTable needs={needs} />
      </div>
      <MovementTable catalog={catalog} movements={stock.movements} />
    </>
  );
}
