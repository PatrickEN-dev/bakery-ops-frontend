import { NumberRow } from "@/components/side-panel/number-row";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Ingredient } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { targetKey } from "@/domain/data-change";
import { MAX_UNITS } from "@/domain/production-run";
import type { PricedItem } from "@/domain/stock";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

type ArrivedItemProps = { ingredient: Ingredient; ordered: PricedItem };

export function arrivedPriceKey(ingredientId: string): string {
  return targetKey({ kind: "pack-prices", ingredientId });
}

export function ArrivedItem({ ingredient, ordered }: ArrivedItemProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, change } = usePanel();
  const { id, name, packKind } = ingredient;
  const priceKey = arrivedPriceKey(id);
  const packs = changes[id] ?? ordered.packs;
  const priceName = text.invoicePrice(packKind);
  return (
    <ul aria-label={name} className="border-b border-line-soft *:border-b-0">
      <QuantityRow
        name={name}
        note={text.ordered(describePacks(localization, ingredient, ordered.packs))}
        label={text.packsLabel(name)}
        value={packs}
        step={1}
        maximum={MAX_UNITS}
        isEdited={packs !== ordered.packs}
        onChange={(typed, isRefused) => change(id, typed, ordered.packs, isRefused)}
      />
      {packs > 0 && (
        <li>
          <NumberRow
            kind="cents"
            name={priceName}
            label={text.priceLabel(priceName, name)}
            value={changes[priceKey] ?? ordered.packPriceCents}
            savedValue={ordered.packPriceCents}
            savedText={format.price(ordered.packPriceCents)}
            maximum={MAX_PRICE_CENTS}
            onChange={(typed, isRefused) => change(priceKey, typed, ordered.packPriceCents, isRefused)}
          />
        </li>
      )}
    </ul>
  );
}
