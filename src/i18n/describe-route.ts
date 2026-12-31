import { PICKUP, type Route } from "@/domain/plant";
import type { Localization } from "./localization";

export function describeRoute({ messages, format }: Localization, { id, leavesAt }: Route): string {
  const text = messages.shopFloor.routes;
  return id === PICKUP ? text.pickup : text.name(format.time(leavesAt));
}
