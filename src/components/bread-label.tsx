import { describeLabel, type LabelledBread } from "@/i18n/describe-label";
import { useLocalization } from "@/i18n/localization-provider";
import { PaperButton } from "./paper-button";

const LABELS_PER_SHEET = 21;

export function BreadLabel({ canPrint, ...bread }: LabelledBread & { canPrint: boolean }) {
  const localization = useLocalization();
  const { oven, ovenNight } = localization.messages.shopFloor;
  const { lot, lines } = describeLabel(localization, bread);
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
        <PaperButton label={ovenNight.printLabels} className="mt-1">
          <LabelSheet {...bread} />
        </PaperButton>
      )}
    </>
  );
}

function LabelSheet(bread: LabelledBread) {
  const localization = useLocalization();
  const { lot, lines } = describeLabel(localization, bread);
  return (
    <ul
      aria-label={localization.messages.shopFloor.oven.label}
      className="paper-sheet hidden grid-cols-3 gap-2 print:grid"
    >
      {Array.from({ length: LABELS_PER_SHEET }, (_, index) => (
        <li key={index} className="min-h-32 break-inside-avoid rounded-field border border-line-soft p-2.5">
          <p className="font-semibold">{bread.product.name}</p>
          <p className="font-semibold">{lot}</p>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </li>
      ))}
    </ul>
  );
}
