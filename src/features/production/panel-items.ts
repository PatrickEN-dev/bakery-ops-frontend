import type { Product } from "@/domain/catalog";
import type { Departure } from "@/domain/night-floor";

export const panelItems = {
  dough: ({ id }: Product) => `dough-${id}`,
  lossOfCart: (cartNumber: number) => `lost-cart-${cartNumber}`,
  blockedBread: (lossId: string) => `blocked-${lossId}`,
  departure: ({ routeId, deliveryDate }: Pick<Departure, "routeId" | "deliveryDate">) =>
    `departure-${routeId}-${deliveryDate}`,
};
