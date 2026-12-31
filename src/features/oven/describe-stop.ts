import type { NightStop } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import type { StopPlace } from "@/domain/stop-places";
import type { Localization } from "@/i18n/localization";

export function describeStopPlace(
  { messages }: Pick<Localization, "messages">,
  { area, oven }: StopPlace,
  { ovens }: Pick<Plant, "ovens">,
): string {
  const { places } = messages.ovenFloor.stop;
  if (area !== "oven") return places[area];
  if (oven !== null) return places.oven(oven);
  if (ovens === 1) return places.onlyOven;
  return ovens === 2 ? places.bothOvens : places.allOvens;
}

export function describeStopReason(
  { messages, format }: Localization,
  { cause, startedAt, minutes }: Pick<NightStop, "cause" | "startedAt" | "minutes">,
): string {
  const text = messages.ovenFloor.stop;
  const reason = messages.shopFloor.stop.causes[cause];
  const time = format.timeOf(startedAt);
  return minutes === null ? text.since(reason, time) : text.at(reason, time);
}
