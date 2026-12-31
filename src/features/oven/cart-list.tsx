import { useId, useState } from "react";
import { cn } from "@/components/cn";
import { RowList } from "@/components/row-list";
import { ShowAllButton } from "@/components/show-all-button";
import { ItemRow } from "@/components/side-panel/item-row";
import { findById, type Product } from "@/domain/catalog";
import { isNearlyEmpty, isPackingLate } from "@/domain/cart-times";
import { nextCart, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import type { Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { describeCartState, describeFewUnits } from "./describe-cart";
import { groupedByDestination } from "./describe-oven";
import { panelItems } from "./panel-items";

const MIDNIGHT = 0;

type CartListProps = {
  carts: CartOnTheFloor[];
  products: Product[];
  plant: Plant;
  now: number;
  isWorking: boolean;
  isBaking: boolean;
};

export function CartList({ carts, products, plant, now, isWorking, isBaking }: CartListProps) {
  const localization = useLocalization();
  const text = localization.messages.shopFloor.oven;
  const headingId = useId();
  const [showsDone, setShowsDone] = useState(false);
  const ready = carts.filter(({ status, isLost }) => status.next === null && !isLost);
  const canHideDone = isBaking && ready.length > 0 && carts.some(({ status }) => status.next !== null);
  const shown = canHideDone && !showsDone ? carts.filter((entry) => !ready.includes(entry)) : carts;
  const next = isBaking ? nextCart(carts) : undefined;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 px-1 sheet:px-0">
        <h3 id={headingId} className="text-section font-semibold">
          {text.list}
        </h3>
        {canHideDone && (
          <ShowAllButton
            isOpen={showsDone}
            label={showsDone ? text.hideDone : text.showDone(ready.length)}
            onToggle={() => setShowsDone(!showsDone)}
          />
        )}
      </div>
      <div className="mt-2 grid gap-5">
        {groupedByDestination(localization, shown, plant).map(({ title, carts: group }) => (
          <div key={group.at(-1)?.cart.number} className="min-w-0">
            <h4 className="mb-1.5 px-1 text-soft sheet:px-0">{title}</h4>
            <RowList aria-label={title}>
              {group.map((entry) => (
                <CartRow
                  key={entry.cart.number}
                  entry={entry}
                  product={findById(products, entry.cart.productId)}
                  plant={plant}
                  now={now}
                  isNext={entry === next}
                  isWorking={isWorking}
                  isBaking={isBaking}
                />
              ))}
            </RowList>
          </div>
        ))}
      </div>
    </section>
  );
}

type CartRowProps = Pick<CartListProps, "plant" | "now" | "isWorking" | "isBaking"> & {
  entry: CartOnTheFloor;
  product: Product;
  isNext: boolean;
};

function CartRow({ entry, product, plant, now, isNext, isWorking, isBaking }: CartRowProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.oven;
  const { cart, status, remainingUnits, isLost, isBlocked } = entry;
  const units = isNearlyEmpty(cart) ? describeFewUnits(localization, entry, product) : format.units(remainingUnits);
  const canRecord = isWorking && status.next !== null;
  return (
    <li className={cn(isNext && "bg-band")}>
      <ItemRow
        item={panelItems.cart(cart.number)}
        action={canRecord ? "change" : "see"}
        className="grid min-h-15 grid-cols-[auto_minmax(0,1fr)] content-center gap-x-3 py-2 sheet:gap-x-5"
      >
        <span className="col-start-2 row-start-1 flex flex-wrap items-center justify-between gap-x-3 whitespace-nowrap">
          <span className={cn("font-medium", isNext && "font-semibold text-accent")}>
            {isNext ? text.nextCart(cart.number) : text.cart(cart.number)}{" "}
          </span>
          {(isBaking || isLost || status.heldAt) && (
            <span
              className={
                status.heldAt || isBlocked
                  ? "rounded-field bg-alert-pale px-2 py-0.5 text-note font-semibold text-alert"
                  : cn(
                      "text-balance whitespace-normal",
                      isPackingLate(entry, plant, now) ? "font-semibold text-alert" : "text-soft",
                    )
              }
            >
              {describeCartState(localization, entry, plant, now)}{" "}
            </span>
          )}
        </span>
        <span className="col-start-1 row-start-1 font-semibold whitespace-nowrap">{format.time(cart.inAt)} </span>
        <span aria-hidden="true" className="invisible col-start-1 row-start-2 h-0 font-semibold whitespace-nowrap">
          {format.time(MIDNIGHT)}
        </span>
        <span className="col-start-2 row-start-2 text-soft">{text.units(product.name, units)}</span>
      </ItemRow>
    </li>
  );
}
