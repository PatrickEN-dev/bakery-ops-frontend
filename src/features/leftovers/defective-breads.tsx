import { useState } from "react";
import { buttonStyles } from "@/components/button";
import { cn } from "@/components/cn";
import { ShowAllButton } from "@/components/show-all-button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { NumberRow } from "@/components/side-panel/number-row";
import { findById, type Product } from "@/domain/catalog";
import type { LeftItem } from "@/domain/leftovers";
import { MAX_UNITS } from "@/domain/production-run";
import type { ReceivedLots } from "@/domain/received-lots";
import { useLocalization } from "@/i18n/localization-provider";

export type LeftLine = Required<LeftItem>;

type DefectiveBreadsProps = {
  lines: LeftLine[];
  savedLines: LeftLine[];
  lots: ReceivedLots[];
  products: Product[];
  onChange: (productId: string, units: number, savedUnits: number, isRefused?: boolean) => void;
};

export function DefectiveBreads({ lines, savedLines, lots, products, onChange }: DefectiveBreadsProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.returns.defect;
  const [isOpen, setIsOpen] = useState(savedLines.some(({ defectiveUnits }) => defectiveUnits > 0));
  const shown = lines.filter(({ units, defectiveUnits }) => units > 0 || defectiveUnits > 0);
  if (shown.length === 0) return null;

  const isShown = isOpen || shown.some(({ units, defectiveUnits }) => defectiveUnits > units);
  const defectiveUnits = shown.reduce((total, line) => total + line.defectiveUnits, 0);
  const describeLots = (productId: string) => {
    const own = lots.find((received) => received.productId === productId)?.lots ?? [];
    return own.length > 0 ? text.lots(own.length, format.list(own)) : undefined;
  };
  const lotsToSee = lots
    .filter(({ productId }) => shown.some((line) => line.productId === productId && line.defectiveUnits > 0))
    .flatMap((received) => received.lots);
  return (
    <div className="mt-2">
      <ShowAllButton
        isOpen={isShown}
        label={defectiveUnits > 0 ? text.withDefect(format.units(defectiveUnits)) : text.ask}
        onToggle={() => setIsOpen(!isOpen)}
        className="text-left"
      />
      {isShown && (
        <>
          <p aria-hidden="true" className="pr-3.5 pb-1 text-right text-note text-soft">
            {text.column}
          </p>
          <div className="grid gap-1.5">
            {shown.map((line) => {
              const { name } = findById(products, line.productId);
              const saved = savedLines.find(({ productId }) => productId === line.productId)?.defectiveUnits ?? 0;
              return (
                <NumberRow
                  key={line.productId}
                  kind="units"
                  name={name}
                  note={describeLots(line.productId)}
                  label={text.label(name)}
                  value={line.defectiveUnits}
                  savedValue={saved}
                  savedText={saved > 0 ? format.units(saved) : undefined}
                  maximum={MAX_UNITS}
                  problem={line.defectiveUnits > line.units ? text.moreThanLeft(format.units(line.units)) : undefined}
                  onChange={(typed, isRefused) => onChange(line.productId, typed, saved, isRefused)}
                />
              );
            })}
          </div>
          {lotsToSee.length > 0 && (
            <p className="mt-1 text-soft">
              {text.whoReceived}{" "}
              {lotsToSee.map((lot) => (
                <GuardedLink
                  key={lot}
                  href={`/${language}/production/past-nights?lot=${lot}`}
                  className={cn(buttonStyles.link, "mr-3")}
                >
                  {lot}
                </GuardedLink>
              ))}
            </p>
          )}
        </>
      )}
    </div>
  );
}
