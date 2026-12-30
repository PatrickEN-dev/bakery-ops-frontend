import { Trash2 } from "lucide-react";
import { Button } from "@/components/button";
import { itemRowId } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { OpenPurchase } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

const HEADING_ID = "on-the-way";

type OnTheWayProps = {
  purchases: OpenPurchase[];
  describe: (purchase: OpenPurchase) => string;
  onCancel: (purchase: OpenPurchase) => void;
};

export function OnTheWay({ purchases, describe, onCancel }: OnTheWayProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const panel = usePanel();
  return (
    <section aria-labelledby={HEADING_ID} className="rounded-panel bg-white p-4 sheet:p-6">
      <h3 id={HEADING_ID} tabIndex={-1} className="text-section font-semibold outline-none">
        {text.onTheWay}
      </h3>
      <ul className="divide-y divide-line-soft">
        {purchases.map((purchase) => {
          const description = describe(purchase);
          return (
            <li key={purchase.id} className="flex items-center gap-2 pt-3 not-last:pb-3">
              <p className="min-w-0 flex-1">
                <span className="first-letter:uppercase">{description}</span>
                <span className="block text-note text-soft">{text.placedAt(format.moment(purchase.placedAt))}</span>
              </p>
              <Button
                variant="secondary"
                id={itemRowId(panelItems.arrival(purchase))}
                aria-label={text.receiveLabel(description)}
                onClick={() => panel.open(panelItems.arrival(purchase))}
              >
                {text.receive}
              </Button>
              <Button
                variant="icon"
                aria-label={text.cancelLabel(description)}
                onClick={() => onCancel(purchase)}
                className="-mr-2.5"
              >
                <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function focusOnTheWay(): void {
  document.getElementById(HEADING_ID)?.focus();
}
