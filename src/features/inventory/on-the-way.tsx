import { Trash2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import type { OpenPurchase } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

type OnTheWayProps = {
  productionDate: IsoDate;
  purchases: OpenPurchase[];
  describe: (purchase: OpenPurchase) => string;
  isCancelling: boolean;
  onCancel: (purchase: OpenPurchase) => void;
};

export function OnTheWay({ productionDate, purchases, describe, isCancelling, onCancel }: OnTheWayProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const panel = usePanel();
  const headingId = useId();
  const describeArrival = ({ expectedOn }: OpenPurchase) => {
    if (expectedOn === productionDate) return text.arrivesToday;
    const onDay = messages.onDay(format.fullDate(expectedOn));
    return expectedOn < productionDate ? text.wasDue(onDay) : text.arrives(onDay);
  };
  return (
    <section aria-labelledby={headingId} className="rounded-panel bg-white p-4 sheet:p-6">
      <h3 id={headingId} className="text-section font-semibold">
        {text.onTheWay}
      </h3>
      <ul className="divide-y divide-line-soft">
        {purchases.map((purchase) => {
          const description = describe(purchase);
          return (
            <li key={purchase.id} className="flex items-center gap-2 pt-3 not-last:pb-3">
              <p className="min-w-0 flex-1">
                <span className="first-letter:uppercase">{description}</span>
                <span className="block text-note text-soft">{describeArrival(purchase)}</span>
              </p>
              <Button
                variant="secondary"
                {...panel.triggerFor(panelItems.arrival(purchase))}
                aria-label={text.receiveLabel(description)}
              >
                {text.receive}
              </Button>
              <Button
                variant="icon"
                focusableWhenDisabled
                disabled={isCancelling}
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
