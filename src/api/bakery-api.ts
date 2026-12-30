import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { DeliveryRecord } from "@/domain/history";
import type { PlanAdjustment } from "@/domain/planning";
import type {
  CustomerQuantity,
  IngredientQuantity,
  ProductionRun,
  ProductQuantity,
} from "@/domain/production-run";
import type { PurchaseItem, Stock } from "@/domain/stock";
import type { Language } from "@/i18n/languages";

type RunCommand = { productionDate: IsoDate };

export type SetOrderQuantity = RunCommand & CustomerQuantity;
export type SetPlannedQuantity = RunCommand & {
  deliveryDate: IsoDate;
  productId: string;
  units: number | null;
};
export type SetPackPrice = { ingredientId: string; packPriceCents: number };
export type SetSalePrice = { productId: string; salePriceCents: number };
export type PlacePurchase = { supplierId: string; items: PurchaseItem[] };
export type ConfirmPicking = RunCommand & { picked: IngredientQuantity[] };
export type ConfirmProduction = RunCommand & { produced: ProductQuantity[] };
export type ConfirmDispatch = RunCommand & { dispatched: CustomerQuantity[] };

export interface BakeryApi {
  onChangeElsewhere(listener: () => void): () => void;

  getCatalog(language: Language): Promise<Catalog>;
  getProductionRun(): Promise<ProductionRun>;
  getPlanAdjustments(): Promise<PlanAdjustment[]>;
  getStock(): Promise<Stock>;
  getHistory(): Promise<DeliveryRecord[]>;

  setOrderQuantity(command: SetOrderQuantity): Promise<void>;
  setPlannedQuantity(command: SetPlannedQuantity): Promise<void>;
  setPackPrice(command: SetPackPrice): Promise<void>;
  setSalePrice(command: SetSalePrice): Promise<void>;
  placePurchase(command: PlacePurchase): Promise<void>;
  receivePurchase(purchaseId: string): Promise<void>;
  confirmPicking(command: ConfirmPicking): Promise<void>;
  confirmProduction(command: ConfirmProduction): Promise<void>;
  confirmDispatch(command: ConfirmDispatch): Promise<void>;
}
