import { MINUTES_PER_HOUR, type Baking } from "@/domain/plant";
import type { Localization } from "@/i18n/localization";

export function describeBaking({ messages, format }: Localization, baking: Baking): string {
  const text = messages.plantCare.program;
  const { unitsPerCart, minutes, celsius, steamSeconds, coolingMinutes, warmUpMinutes } = baking;
  const rest = format.duration(baking.coldRestHours * MINUTES_PER_HOUR);
  return [
    text.units(format.units(unitsPerCart)),
    baking.restsInTheCold && text.cold(rest, format.duration(warmUpMinutes)),
    text.oven(minutes, format.celsius(celsius), steamSeconds),
    text.cooling(format.duration(coolingMinutes)),
  ]
    .filter(Boolean)
    .join(", ");
}
