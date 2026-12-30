import type { Product } from "@/domain/catalog";
import type { ProductQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";

type UnitsTotalProps = {
  quantities: readonly ProductQuantity[];
  previousQuantities?: readonly ProductQuantity[];
  products: readonly Product[];
  note?: string;
};

export function UnitsTotal({ quantities, previousQuantities = quantities, products, note }: UnitsTotalProps) {
  const localization = useLocalization();
  const total = describeQuantities(localization, quantities, products);
  const previousTotal = describeQuantities(localization, previousQuantities, products);
  return (
    <div className="border-b border-line-soft pb-3">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span role="status" className="text-total">
          {total}
        </span>
        {total !== previousTotal && (
          <span className="text-soft">{localization.messages.previously(previousTotal)}</span>
        )}
      </p>
      {note && <p className="text-soft">{note}</p>}
    </div>
  );
}
