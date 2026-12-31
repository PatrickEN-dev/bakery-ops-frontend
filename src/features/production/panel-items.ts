import type { Product } from "@/domain/catalog";
import type { Departure, DoughRecord } from "@/domain/night-floor";

export const panelItems = {
  dough: ({ id }: Pick<Product, "id">) => `dough-${id}`,
  madeDough: ({ productId, number }: Pick<DoughRecord, "productId" | "number">) => `made-dough-${productId}-${number}`,
  lossOfCart: (cartNumber: number) => `lost-cart-${cartNumber}`,
  blockedBread: (lossId: string) => `blocked-${lossId}`,
  departure: ({ routeId, deliveryDate }: Pick<Departure, "routeId" | "deliveryDate">) =>
    `departure-${routeId}-${deliveryDate}`,
};
