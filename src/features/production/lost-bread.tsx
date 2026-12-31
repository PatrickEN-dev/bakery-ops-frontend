import { useEffect, useId, useRef } from "react";
import { BreadLossNotice, type BreadLossChange } from "@/components/bread-loss-notice";
import { NewItemButton } from "@/components/new-item-button";
import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import { findById, type Product } from "@/domain/catalog";
import type { BreadLoss } from "@/domain/night-floor";
import { describeDestination, describeLoss } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";

type LostBreadProps = {
  losses: BreadLoss[];
  products: Product[];
  isCounted: boolean;
  lastChange: BreadLossChange | null;
  onUndone: () => void;
};

export function LostBread({ losses, products, isCounted, lastChange, onUndone }: LostBreadProps) {
  const localization = useLocalization();
  const { shopFloor, doughRoom } = localization.messages;
  const { loss: text, oven } = shopFloor;
  const titleId = useId();
  const report = useRef<HTMLDivElement>(null);
  const lossesSeen = useRef(losses.length);

  useEffect(() => {
    const isShorter = losses.length < lossesSeen.current;
    lossesSeen.current = losses.length;
    if (isShorter && document.activeElement === document.body) report.current?.querySelector("button")?.focus();
  }, [losses.length]);

  return (
    <div className="mb-3 grid max-w-180 gap-3 sheet:mb-5">
      <div className="empty:hidden has-[>:empty]:hidden">
        <BreadLossNotice change={lastChange} onUndone={onUndone} />
      </div>
      {losses.length > 0 && (
        <section aria-labelledby={titleId}>
          <h3 id={titleId} className="mb-1.5 px-1 font-semibold sheet:px-0">
            {text.list}
          </h3>
          <RowList aria-labelledby={titleId}>
            {losses.map((loss) => (
              <li key={loss.id}>
                <ItemRow
                  item={loss.id}
                  action="change"
                  className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-4 py-2"
                >
                  <span>
                    <span className="block font-medium">{findById(products, loss.productId).name} </span>
                    <span className="block">{describeLoss(localization, loss.cause, [loss], products)} </span>
                  </span>
                  <span className="text-right text-note text-soft">
                    {loss.cartNumber !== null && <span className="block">{oven.cart(loss.cartNumber)} </span>}
                    {describeDestination(localization, loss)}
                  </span>
                </ItemRow>
              </li>
            ))}
          </RowList>
          <p className="mt-1.5 px-1 text-soft sheet:px-0">
            {isCounted ? doughRoom.lossesAreOut : text.countStartsLower}
          </p>
        </section>
      )}
      <div ref={report}>
        <NewItemButton label={text.report} />
      </div>
    </div>
  );
}
