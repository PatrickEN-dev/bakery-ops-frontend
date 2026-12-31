import type { Supplier } from "@/domain/catalog";
import type { Lot, OpenPurchase } from "@/domain/stock";

export const panelItems = {
  movements: "movements",
  purchase: ({ id }: Supplier) => `buy-${id}`,
  lot: ({ id }: Lot) => `lot-${id}`,
  arrival: ({ id }: OpenPurchase) => `receive-${id}`,
};
