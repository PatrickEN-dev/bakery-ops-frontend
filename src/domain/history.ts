import type { IsoDate } from "./calendar";

export type CustomerSale = { customerId: string; dispatchedUnits: number; soldUnits: number };

export type DeliveryRecord = {
  deliveryDate: IsoDate;
  productId: string;
  producedUnits: number;
  unitCostCents: number;
  sales: CustomerSale[];
};

export function dispatchedUnits(record: DeliveryRecord): number {
  return record.sales.reduce((total, sale) => total + sale.dispatchedUnits, 0);
}

export function soldUnits(record: DeliveryRecord): number {
  return record.sales.reduce((total, sale) => total + sale.soldUnits, 0);
}
