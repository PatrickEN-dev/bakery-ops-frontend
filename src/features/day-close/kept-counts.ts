import { keptValue, useKeptValue } from "@/components/kept-value";
import { markUnsaved } from "@/components/unsaved-work";
import type { IsoDate } from "@/domain/calendar";
import type { CountedNumbers } from "./counted-numbers";

type KeptCounts = { productionDate: IsoDate; numbers: CountedNumbers };

const NOTHING_COUNTED: CountedNumbers = { picked: {}, produced: {}, dispatched: {} };

const keptCounts = keptValue<KeptCounts | null>(null);

export function useCountedNumbers(productionDate: IsoDate): CountedNumbers {
  return numbersOf(useKeptValue(keptCounts), productionDate);
}

export function keepCounts(productionDate: IsoDate, counted: Partial<CountedNumbers>): void {
  const numbers = { ...numbersOf(keptCounts.read(), productionDate), ...counted };
  keptCounts.write({ productionDate, numbers });
  markUnsaved(
    "day-close",
    Object.values(numbers).some((step) => Object.keys(step).length > 0),
  );
}

function numbersOf(kept: KeptCounts | null, productionDate: IsoDate): CountedNumbers {
  return kept?.productionDate === productionDate ? kept.numbers : NOTHING_COUNTED;
}
