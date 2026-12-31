import type { UpkeepTask } from "@/domain/upkeep";

export const panelItems = {
  plant: "plant",
  routeOf: (customerId: string) => `routes-${customerId}`,
  cart: (cartNumber: number) => `cart-${cartNumber}`,
  lossOfCart: (cartNumber: number) => `lost-cart-${cartNumber}`,
  stop: "stop",
  pastStop: (stopId: string) => `stop-${stopId}`,
  rooms: "rooms",
  capacity: "capacity",
  upkeep: (task: UpkeepTask) => `upkeep-${task}`,
};
