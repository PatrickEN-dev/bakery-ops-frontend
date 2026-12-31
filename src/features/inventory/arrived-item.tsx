import { NumberRow } from "@/components/side-panel/number-row";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { addDays, type IsoDate } from "@/domain/calendar";
import type { Ingredient } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { targetKey } from "@/domain/data-change";
import { MAX_UNITS } from "@/domain/production-run";
import type { PricedItem } from "@/domain/stock";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

const MAX_LOT_CODE_LENGTH = 20;

type ArrivedItemProps = { ingredient: Ingredient; ordered: PricedItem; today: IsoDate };

export function arrivedPriceKey(ingredientId: string): string {
  return targetKey({ kind: "pack-prices", ingredientId });
}

export const arrivedLotKeys = {
  expiry: (ingredientId: string) => `expiry/${ingredientId}`,
  code: (ingredientId: string) => `lot/${ingredientId}`,
};

export function usualExpiry({ shelfLifeDays }: Ingredient, today: IsoDate): string {
  return shelfLifeDays === undefined ? "" : addDays(today, shelfLifeDays);
}

export function ArrivedItem({ ingredient, ordered, today }: ArrivedItemProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, texts, change, changeText } = usePanel();
  const { id, name, packKind } = ingredient;
  const priceKey = arrivedPriceKey(id);
  const packs = changes[id] ?? ordered.packs;
  const expiryKey = arrivedLotKeys.expiry(id);
  const codeKey = arrivedLotKeys.code(id);
  const usual = usualExpiry(ingredient, today);
  const expiresOn = texts[expiryKey] ?? usual;
  const priceName = text.invoicePrice(packKind);
  return (
    <ul aria-label={name} className="grid gap-1.5 not-last:mb-5">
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
          <div className="item-card mt-1.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-3 px-3.5 pt-2 pb-3.5">
            <TextField
              type="date"
              label={messages.ingredientLots.expiryDate}
              name={messages.ingredientLots.expiryLabel(name)}
              value={expiresOn}
              min={today}
              problem={expiresOn !== "" && expiresOn < today ? messages.ingredientLots.alreadyExpired : undefined}
              onChange={(typed) => changeText(expiryKey, typed, usual)}
            />
            <TextField
              label={messages.ingredientLots.optionalLot}
              name={messages.ingredientLots.lotLabel(name)}
              value={texts[codeKey] ?? ""}
              maxLength={MAX_LOT_CODE_LENGTH}
              onChange={(typed) => changeText(codeKey, typed, "")}
            />
          </div>
        </li>
      )}
    </ul>
  );
}
