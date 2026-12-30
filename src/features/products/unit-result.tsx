import { cn } from "@/components/cn";
import { rawMaterialMargin } from "@/domain/costing";
import { useLocalization } from "@/i18n/localization-provider";

type UnitResultProps = { salePriceCents: number; unitCostCents: number | null; savedUnitCostCents: number | null };

export function UnitResult({ salePriceCents, unitCostCents, savedUnitCostCents }: UnitResultProps) {
  const { messages, format } = useLocalization();
  const text = messages.products;
  if (unitCostCents === null) {
    return (
      <p role="status" className="border-y border-line-soft py-3 text-soft">
        {text.costIsUnknown}
      </p>
    );
  }
  const { marginCents } = rawMaterialMargin(salePriceCents, unitCostCents);
  const cost = format.price(unitCostCents);
  const costBefore = savedUnitCostCents === null ? cost : format.price(savedUnitCostCents);
  return (
    <p role="status" className="border-y border-line-soft py-3">
      {salePriceCents > 0 && (
        <span className={cn("block text-result font-semibold", marginCents <= 0 && "text-alert")}>
          {marginCents <= 0 ? text.loses(format.price(-marginCents)) : text.leaves(format.price(marginCents))}
        </span>
      )}
      <span className="flex flex-wrap items-center gap-x-2 text-soft">
        {text.unitCost(cost)}
        {cost !== costBefore && (
          <span className="rounded-field bg-butter px-1.5 py-0.5 text-note text-ink">{text.costWas(costBefore)}</span>
        )}
      </span>
    </p>
  );
}
