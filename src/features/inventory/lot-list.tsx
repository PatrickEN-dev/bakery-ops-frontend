import { useState } from "react";
import { Button } from "@/components/button";
import { ShowAllButton } from "@/components/show-all-button";
import { ItemRow } from "@/components/side-panel/item-row";
import type { IsoDate } from "@/domain/calendar";
import type { UnusedLot } from "@/domain/lots";
import type { Lot } from "@/domain/stock";
import { describeUnusedLot } from "@/i18n/describe-unused-lot";
import { useLocalization } from "@/i18n/localization-provider";
import { describeExpiry } from "./describe-lot";
import { panelItems } from "./panel-items";

const FINISHED_LOTS_SHOWN = 3;

type LotListProps = { lots: Lot[]; today: IsoDate };

export function LotList({ lots, today }: LotListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.ingredientLots;
  const history = messages.nightHistory;
  const [showsAll, setShowsAll] = useState(false);
  const inStock = lots
    .filter(({ grams }) => grams > 0)
    .toSorted(
      (a, b) => Number(!a.expiresOn) - Number(!b.expiresOn) || String(a.expiresOn).localeCompare(String(b.expiresOn)),
    );
  const everyFinished = lots.filter(({ grams }) => grams === 0).toReversed();
  const finished = showsAll ? everyFinished : everyFinished.slice(0, FINISHED_LOTS_SHOWN);
  if (inStock.length + finished.length === 0) return null;
  return (
    <section className="mb-5">
      <h3 className="mt-5 mb-2 font-semibold">{text.title}</h3>
      <ul className="item-cards">
        {[...inStock, ...finished].map((lot) => (
          <li key={lot.id}>
            <ItemRow
              item={panelItems.lot(lot)}
              action="see"
              layout="compact"
              className="flex min-h-13 items-center justify-between gap-4 py-2"
            >
              <span>
                <span className="first-letter:uppercase">{describeExpiry(localization, lot, today)}</span>
                {lot.code && <span className="block text-note text-soft">{text.code(lot.code)}</span>}
              </span>
              <span className="whitespace-nowrap">
                {lot.grams > 0 ? messages.kilograms(format.kilograms(lot.grams)) : text.finished}
              </span>
            </ItemRow>
          </li>
        ))}
      </ul>
      {everyFinished.length > FINISHED_LOTS_SHOWN && (
        <ShowAllButton
          isOpen={showsAll}
          label={showsAll ? history.hideFinished : history.showFinished(everyFinished.length)}
          onToggle={() => setShowsAll(!showsAll)}
        />
      )}
    </section>
  );
}

type UnusedWarningProps = { unused: UnusedLot[]; onTakeOut: (grams: number) => void };

export function UnusedWarning({ unused, onTakeOut }: UnusedWarningProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.ingredientLots;
  if (unused.length === 0) return null;
  const expiredGrams = unused.reduce((total, { grams, isExpired }) => (isExpired ? total + grams : total), 0);
  return (
    <div className="mb-3 rounded-control bg-alert-pale px-4 py-3">
      {unused.map((one) => (
        <p key={one.lot.id} className="font-semibold text-alert">
          {describeUnusedLot(localization, one)}
        </p>
      ))}
      {expiredGrams > 0 ? (
        <Button variant="secondary" className="mt-2" onClick={() => onTakeOut(expiredGrams)}>
          {text.takeOut(messages.kilograms(format.kilograms(expiredGrams)))}
        </Button>
      ) : (
        <p className="text-small">{text.notCountedAsStock}</p>
      )}
    </div>
  );
}
