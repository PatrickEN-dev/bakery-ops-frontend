import { countsOfNight, keptCounts } from "@/components/kept-counts";
import { useKeptValue } from "@/components/kept-value";
import type { IsoDate } from "@/domain/calendar";
import type { CountedNumbers } from "./counted-numbers";

export function useCountedNumbers(productionDate: IsoDate): CountedNumbers {
  return countsOfNight(useKeptValue(keptCounts), productionDate);
}

export function keepCounts(productionDate: IsoDate, counted: Partial<CountedNumbers>): void {
  const numbers = { ...countsOfNight(keptCounts.read(), productionDate), ...counted };
  keptCounts.write({ productionDate, numbers });
}
