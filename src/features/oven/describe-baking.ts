import type { Baking } from "@/domain/plant";
import type { Localization } from "@/i18n/localization";

export function describeBaking(
  { messages, format }: Localization,
  { unitsPerCart, minutes, celsius, coolingMinutes }: Baking,
): string {
  return messages.shopFloor.ovenNight.plant.breadProgram(
    format.units(unitsPerCart),
    minutes,
    format.celsius(celsius),
    format.duration(coolingMinutes),
  );
}
