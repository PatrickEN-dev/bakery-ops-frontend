import type { Supplier } from "@/domain/catalog";
import type { OpenPurchase } from "@/domain/stock";

export const panelItems = {
  movements: "movements",
  purchase: ({ id }: Supplier) => `buy-${id}`,
  arrival: ({ id }: OpenPurchase) => `receive-${id}`,
};
