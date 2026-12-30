import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { DataChange } from "@/domain/data-change";
import type { DeliveryRecord } from "@/domain/history";
import type { PlanAdjustment } from "@/domain/planning";
import type { CustomerQuantity, IngredientQuantity, ProductionRun, ProductQuantity } from "@/domain/production-run";
import type { PurchaseItem, Stock } from "@/domain/stock";
import type { Language } from "@/i18n/languages";

type RunCommand = { productionDate: IsoDate };

export type PlannedChange = { deliveryDate: IsoDate; productId: string; units: number | null };
export type PackPrice = { ingredientId: string; packPriceCents: number };
export type SalePrice = { productId: string; salePriceCents: number };

export type SetOrderQuantities = RunCommand & { quantities: CustomerQuantity[] };
export type SetPlannedQuantities = RunCommand & { changes: PlannedChange[] };
export type SetPrices = { packPrices: PackPrice[]; salePrices: SalePrice[] };
export type PlacePurchase = { supplierId: string; items: PurchaseItem[] };
export type ReceivePurchase = { purchaseId: string; items: PurchaseItem[] };
export type CountStock = { counts: IngredientQuantity[] };
export type ApplyChanges = RunCommand & { changes: DataChange[] };
export type ConfirmPicking = RunCommand & { picked: IngredientQuantity[] };
export type ConfirmProduction = RunCommand & { produced: ProductQuantity[] };
export type ConfirmDispatch = RunCommand & { dispatched: CustomerQuantity[] };
export type ReopenLastStep = RunCommand;

export interface BakeryApi {
  onChangeElsewhere(listener: () => void): () => void;

  getCatalog(language: Language): Promise<Catalog>;
  getProductionRun(): Promise<ProductionRun>;
  getPlanAdjustments(): Promise<PlanAdjustment[]>;
  getStock(): Promise<Stock>;
  getHistory(): Promise<DeliveryRecord[]>;

  setOrderQuantities(command: SetOrderQuantities): Promise<void>;
  setPlannedQuantities(command: SetPlannedQuantities): Promise<void>;
  setPrices(command: SetPrices): Promise<void>;
  placePurchase(command: PlacePurchase): Promise<void>;
  receivePurchase(command: ReceivePurchase): Promise<void>;
  cancelPurchase(purchaseId: string): Promise<void>;
  restorePurchase(purchaseId: string): Promise<void>;
  countStock(command: CountStock): Promise<void>;
  applyChanges(command: ApplyChanges): Promise<void>;
  confirmPicking(command: ConfirmPicking): Promise<void>;
  confirmProduction(command: ConfirmProduction): Promise<void>;
  confirmDispatch(command: ConfirmDispatch): Promise<void>;
  reopenLastStep(command: ReopenLastStep): Promise<void>;
}
