import type { NightFloor } from "./night-floor";
import type { ClosedRun } from "./night-path";
import type { Plant } from "./plant";

export type PastNight = {
  run: ClosedRun;
  floor: NightFloor;
  plant: Plant;
  specialOrders: { id: string; customerName: string }[];
};
