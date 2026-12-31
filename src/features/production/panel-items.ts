import type { Product } from "@/domain/catalog";

export const panelItems = {
  dough: ({ id }: Product) => `dough-${id}`,
  lossOfCart: (cartNumber: number) => `lost-cart-${cartNumber}`,
  blockedBread: (lossId: string) => `blocked-${lossId}`,
  departure: (routeId: string) => `departure-${routeId}`,
};
