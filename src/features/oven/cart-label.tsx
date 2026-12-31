import { createPortal } from "react-dom";
import { Button } from "@/components/button";
import { useLocalization } from "@/i18n/localization-provider";
import { describeLabel, type LabelledCart } from "./describe-label";

const LABELS_PER_SHEET = 21;

export function CartLabel({ canPrint, ...cart }: LabelledCart & { canPrint: boolean }) {
  const localization = useLocalization();
  const { oven, ovenNight } = localization.messages.shopFloor;
  const { lot, lines } = describeLabel(localization, cart);
  return (
    <>
      <h3 className="mt-4 font-semibold">{oven.label}</h3>
      <ul className="item-card mt-2 grid gap-0.5 px-3.5 py-2.5">
        <li className="font-semibold">{lot}</li>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {canPrint && (
        <>
          <Button variant="quiet" onClick={() => window.print()} className="mt-1">
            {ovenNight.printLabels}
          </Button>
          {createPortal(<LabelSheet {...cart} />, document.body)}
        </>
      )}
    </>
  );
}

function LabelSheet(cart: LabelledCart) {
  const localization = useLocalization();
  const { lot, lines } = describeLabel(localization, cart);
  return (
    <ul
      aria-label={localization.messages.shopFloor.oven.label}
      className="paper-sheet hidden grid-cols-3 gap-2 print:grid"
    >
      {Array.from({ length: LABELS_PER_SHEET }, (_, index) => (
        <li key={index} className="min-h-32 break-inside-avoid rounded-field border border-line-soft p-2.5">
          <p className="font-semibold">{cart.product.name}</p>
          <p className="font-semibold">{lot}</p>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </li>
      ))}
    </ul>
  );
}
