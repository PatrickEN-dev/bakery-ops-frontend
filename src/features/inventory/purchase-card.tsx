import { useMutation } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useId } from "react";
import type { PlacePurchase } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Supplier } from "@/domain/catalog";
import { purchaseCostCents, type IngredientNeed } from "@/domain/purchasing";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

type PurchaseCardProps = {
  supplier: Supplier;
  needs: IngredientNeed[];
  isMain: boolean;
  onPlaced: (purchaseId: string) => void;
};

export function PurchaseCard({ supplier, needs, isMain, onPlaced }: PurchaseCardProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const panel = usePanel();
  const titleId = useId();
  const supplierId = useId();
  const placePurchase = useMutation({
    mutationFn: (command: PlacePurchase) => bakeryApi.placePurchase(command),
    onSuccess: (purchaseId) => onPlaced(purchaseId),
  });
  const softText = isMain ? "text-on-action" : "text-soft";
  return (
    <section
      aria-labelledby={`${titleId} ${supplierId}`}
      className={cn("rounded-panel p-4 sheet:p-6", isMain ? "bg-action text-white" : "bg-white")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id={titleId} className="text-section font-semibold sheet:text-figure">
            {text.buy}
          </h3>
          <p id={supplierId} className={cn("text-note sheet:text-body", softText)}>
            {supplier.name}
          </p>
        </div>
        <Button
          variant="icon"
          {...panel.triggerFor(panelItems.purchase(supplier))}
          aria-label={text.changePurchase(supplier.name)}
          className={cn(
            "-mt-1.5 -mr-2.5",
            isMain && "text-on-action hover:bg-white/12 hover:text-white focus-visible:outline-white",
          )}
        >
          <Pencil aria-hidden="true" className="size-4.5 stroke-[1.75]" />
        </Button>
      </div>
      <ul className="mt-2 mb-4 grid gap-2 sheet:mt-4 sheet:mb-5">
        {needs.map((need) => (
          <li key={need.ingredient.id} className="flex items-baseline justify-between gap-4">
            <span>
              {need.ingredient.name}
              <span className={cn("block text-note", softText)}>
                {describePacks(localization, need.ingredient, need.packsToBuy)}
              </span>
            </span>
            <b>{format.price(purchaseCostCents([need]))}</b>
          </li>
        ))}
      </ul>
      <Button
        variant={isMain ? "onAction" : "secondary"}
        focusableWhenDisabled
        disabled={placePurchase.isPending}
        aria-label={text.placePurchaseLabel(supplier.name)}
        onClick={() =>
          placePurchase.mutate({
            supplierId: supplier.id,
            items: needs.map(({ ingredient, packsToBuy }) => ({ ingredientId: ingredient.id, packs: packsToBuy })),
          })
        }
        className="w-full"
      >
        {text.placePurchase}
      </Button>
    </section>
  );
}
