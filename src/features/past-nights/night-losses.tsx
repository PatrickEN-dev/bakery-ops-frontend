import { findById, type Product } from "@/domain/catalog";
import { lossesByBread, type PastNight } from "@/domain/past-night";
import { describeDestination, lossCauseNames } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { FoldedSection } from "./folded-section";

type NightLossesProps = { night: PastNight; products: Product[] };

export function NightLosses({ night, products }: NightLossesProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.nightHistory;
  const causeNames = lossCauseNames(localization);
  const breads = lossesByBread(night);
  if (breads.length === 0) return null;
  const lossCents = breads.reduce((total, bread) => total + bread.lossCents, 0);
  return (
    <FoldedSection title={text.lost(format.roundedPrice(lossCents))}>
      <ul className="item-cards *:px-3.5 *:py-2.5">
        {breads.map((bread) => (
          <li key={bread.productId}>
            <p className="flex items-baseline justify-between gap-4 font-medium">
              <span className="max-w-2/3 wrap-break-word">{findById(products, bread.productId).name}</span>
              <span className="whitespace-nowrap">{format.price(bread.lossCents)}</span>
            </p>
            <ul className="mt-1 text-note text-soft">
              {bread.losses.map((loss) => {
                const kind = text.lossTo(causeNames[loss.cause], describeDestination(localization, loss));
                return (
                  <li key={kind} className="flex justify-between gap-4">
                    <span className="max-w-2/3 wrap-break-word">{kind}</span>
                    <span>{format.units(loss.units)}</span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </FoldedSection>
  );
}
