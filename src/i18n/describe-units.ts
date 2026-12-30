import type { Localization } from "./localization";

export function describeUnits({ messages, format }: Localization, units: number): string {
  return messages.unitCount(units, format.units(units));
}
