import type { Supplier } from "@/domain/catalog";
import type { Lot, OpenPurchase } from "@/domain/stock";

export const panelItems = {
  movements: "movements",
  otherPurchase: "other-purchase",
  oldPrices: "old-prices",
  purchase: ({ id }: Supplier) => `buy-${id}`,
  lot: ({ id }: Lot) => `lot-${id}`,
  arrival: ({ id }: Pick<OpenPurchase, "id">) => `receive-${id}`,
};
