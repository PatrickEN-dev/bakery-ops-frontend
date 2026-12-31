import { addDays, type IsoDate } from "./calendar";
import type { Ingredient } from "./catalog";

const RECENT_PRICE_DAYS = 30;

export function hasOldPrice({ pricedOn }: Pick<Ingredient, "pricedOn">, today: IsoDate): boolean {
  return pricedOn !== undefined && pricedOn < addDays(today, -RECENT_PRICE_DAYS);
}
