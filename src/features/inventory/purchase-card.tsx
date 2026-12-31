import { useMutation } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useId } from "react";
import type { PlacePurchase } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { usePanel } from "@/components/side-panel/use-panel";
import {
  isOnlyForSpecialOrders,
  purchaseCostCents,
  type IngredientNeed,
  type SuggestedPurchase,
} from "@/domain/purchasing";
import { describeDeadline } from "@/i18n/describe-deadline";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";
import { CopyOrder } from "./copy-order";
import { describeOrder } from "./describe-order";
import { panelItems } from "./panel-items";

type PurchaseCardProps = {
  purchase: SuggestedPurchase;
  isMain: boolean;
  onPlaced: (purchaseId: string) => void;
};

export function PurchaseCard({ purchase, isMain, onPlaced }: PurchaseCardProps) {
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
  const { supplier, needs, neededOn, isLate } = purchase;
  const describeNeed = (need: IngredientNeed) => {
    const packs = describePacks(localization, need.ingredient, need.packsToBuy);
    const [specialOrder] = need.bookedBy;
    return specialOrder && isOnlyForSpecialOrders(need)
      ? text.packsForSpecialOrders(packs, need.bookedBy.length, specialOrder.customerName)
      : packs;
  };
  const softText = isMain ? "text-on-action" : "text-soft";
  return (
    <section
      aria-labelledby={`${titleId} ${supplierId}`}
      className={cn("card lands p-4 sheet:p-6", isMain ? "crust text-white" : "on-white")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id={titleId} className="text-section font-semibold sheet:text-figure">
            {text.buyWhen(describeDeadline(localization, purchase))}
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
      {isLate && <p className="mt-2 font-medium">{messages.tooLateFor(format.weekdayInSentence(neededOn))}</p>}
      <ul className="item-cards mt-3 sheet:mt-4">
        {needs.map((need) => (
          <li
            key={need.ingredient.id}
            className={cn(
              "flex items-baseline justify-between gap-4 px-3.5 py-2",
              isMain && "border-transparent bg-white/8",
            )}
          >
            <span>
              {need.ingredient.name}
              <span className={cn("block text-note", softText)}>{describeNeed(need)}</span>
            </span>
            <b className="whitespace-nowrap">{format.price(purchaseCostCents([need]))}</b>
          </li>
        ))}
        {needs.length > 1 && (
          <li className="flex justify-between gap-4 border-transparent bg-transparent px-3.5 pt-1">
            {text.total} <b className="whitespace-nowrap">{format.price(purchaseCostCents(needs))}</b>
          </li>
        )}
      </ul>
      <div className="relative mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 sheet:mt-5">
        <Button
          variant={isMain ? "onAction" : "secondary"}
          focusableWhenDisabled
          disabled={placePurchase.isPending}
          aria-describedby={supplierId}
          onClick={() =>
            placePurchase.mutate({
              supplierId: supplier.id,
              items: needs.map(({ ingredient, packsToBuy }) => ({ ingredientId: ingredient.id, packs: packsToBuy })),
            })
          }
          className="flex-1"
        >
          {text.placePurchase}
        </Button>
        <CopyOrder
          order={describeOrder(localization, purchase)}
          descriptionId={supplierId}
          className={isMain ? "decoration-on-action focus-visible:outline-white" : undefined}
        />
      </div>
    </section>
  );
}
