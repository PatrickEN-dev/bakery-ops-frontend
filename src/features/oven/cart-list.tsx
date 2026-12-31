import { useId, useState } from "react";
import { cn } from "@/components/cn";
import { RowList } from "@/components/row-list";
import { ShowAllButton } from "@/components/show-all-button";
import { ItemRow } from "@/components/side-panel/item-row";
import { findById, type Product } from "@/domain/catalog";
import type { Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import type { CartOnTheFloor } from "./carts-on-the-floor";
import { describeCartState, groupedByDestination } from "./describe-oven";
import { panelItems } from "./panel-items";

const MIDNIGHT = 0;

type CartListProps = { carts: CartOnTheFloor[]; products: Product[]; plant: Plant; isWorking: boolean };

export function CartList({ carts, products, plant, isWorking }: CartListProps) {
  const localization = useLocalization();
  const text = localization.messages.shopFloor.oven;
  const headingId = useId();
  const [showsDone, setShowsDone] = useState(false);
  const unfinished = carts.filter(({ status }) => status.next !== null);
  const doneCount = carts.length - unfinished.length;
  const canHideDone = doneCount > 0 && unfinished.length > 0;
  const shown = canHideDone && !showsDone ? unfinished : carts;
  const next = isWorking ? unfinished.find(({ status }) => !status.heldAt) : undefined;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 px-1 sheet:px-0">
        <h3 id={headingId} className="text-section font-semibold">
          {text.list}
        </h3>
        {canHideDone && (
          <ShowAllButton
            isOpen={showsDone}
            label={showsDone ? text.hideDone : text.showDone(doneCount)}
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
                  isNext={entry === next}
                  isWorking={isWorking}
                />
              ))}
            </RowList>
          </div>
        ))}
      </div>
    </section>
  );
}

type CartRowProps = { entry: CartOnTheFloor; product: Product; isNext: boolean; isWorking: boolean };

function CartRow({ entry, product, isNext, isWorking }: CartRowProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.oven;
  const { cart, status, readings } = entry;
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
          {(isWorking || readings.length > 0) && (
            <span
              className={
                status.heldAt
                  ? "rounded-field bg-alert-pale px-2 py-0.5 text-note font-semibold text-alert"
                  : "text-soft"
              }
            >
              {describeCartState(localization, entry)}{" "}
            </span>
          )}
        </span>
        <span className="col-start-1 row-start-1 font-semibold whitespace-nowrap">{format.time(cart.inAt)} </span>
        <span aria-hidden="true" className="invisible col-start-1 row-start-2 h-0 font-semibold whitespace-nowrap">
          {format.time(MIDNIGHT)}
        </span>
        <span className="col-start-2 row-start-2 text-soft">{text.units(product.name, format.units(cart.units))}</span>
      </ItemRow>
    </li>
  );
}
