import { isSamePlace, openStops, type NightFloor, type NightStop } from "./night-floor";
import type { Plant } from "./plant";

export type StopPlace = Pick<NightStop, "area" | "oven">;

export function placesStillWorking({ ovens }: Pick<Plant, "ovens">, floor: Pick<NightFloor, "stops">): StopPlace[] {
  const eachOven = Array.from({ length: ovens }, (_, index): StopPlace => ({ area: "oven", oven: index + 1 }));
  const places: StopPlace[] = [
    ...(ovens > 1 ? eachOven : []),
    { area: "oven", oven: null },
    { area: "dough", oven: null },
    { area: "packing", oven: null },
  ];
  const stopped = openStops(floor);
  return places.filter((place) => !stopped.some((stop) => isSamePlace(stop, place)));
}
