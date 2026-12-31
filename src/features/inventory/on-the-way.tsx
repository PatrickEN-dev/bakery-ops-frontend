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
};

export function OnTheWay({ productionDate, purchases, describe }: OnTheWayProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const panel = usePanel();
  const headingId = useId();
  const firstToArrive = purchases.toSorted((a, b) => a.expectedOn.localeCompare(b.expectedOn));
  const describeArrival = ({ expectedOn, isRest }: OpenPurchase) => {
    if (isRest) return text.missingFromDelivery;
    if (expectedOn === productionDate) return text.arrivesToday;
    const onDay = messages.onDay(format.fullDate(expectedOn));
    return expectedOn < productionDate ? text.wasDue(onDay) : text.arrives(onDay);
  };
  return (
    <section aria-labelledby={headingId} className="card lands bg-white p-4 sheet:p-6">
      <h3 id={headingId} className="text-section font-semibold">
        {text.onTheWay}
      </h3>
      <ul className="divide-y divide-line-soft">
        {firstToArrive.map((purchase) => {
          const description = describe(purchase);
          return (
            <li key={purchase.id} className="flex items-center gap-4 pt-3 not-last:pb-3">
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}
