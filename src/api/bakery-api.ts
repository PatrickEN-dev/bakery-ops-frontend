import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { CatalogChange } from "@/domain/catalog-change";
import type { DataChange } from "@/domain/data-change";
import type { ReportedDelivery } from "@/domain/history";
import type { LeftoversChange } from "@/domain/leftovers";
import type { PlanAdjustment } from "@/domain/planning";
import type { CustomerQuantity, IngredientQuantity, ProductionRun, ProductQuantity } from "@/domain/production-run";
import type { SpecialOrder } from "@/domain/special-order";
import type { PricedItem, PurchaseItem, Stock } from "@/domain/stock";
import type { Language } from "@/i18n/languages";

type RunCommand = { productionDate: IsoDate };

export type ApplyChanges = RunCommand & { changes: DataChange[] };
export type SaveSpecialOrder = RunCommand & { before: SpecialOrder | null; after: SpecialOrder | null };
export type RecordLeftovers = RunCommand & LeftoversChange;
export type ChangeCatalog = RunCommand & CatalogChange & { language: Language };
export type PlacePurchase = { supplierId: string; items: PurchaseItem[] };
export type ReceivePurchase = { purchaseId: string; items: PricedItem[] };
export type ConfirmPicking = RunCommand & { picked: IngredientQuantity[] };
export type ConfirmProduction = RunCommand & { produced: ProductQuantity[] };
export type ConfirmDispatch = RunCommand & { dispatched: CustomerQuantity[] };
export type ReopenLastStep = RunCommand;

export interface BakeryApi {
  onChangeElsewhere(listener: () => void): () => void;

  getCatalog(language: Language): Promise<Catalog>;
  getProductionRun(): Promise<ProductionRun>;
  getPlanAdjustments(): Promise<PlanAdjustment[]>;
  getSpecialOrders(): Promise<SpecialOrder[]>;
  getStock(): Promise<Stock>;
  getHistory(): Promise<ReportedDelivery[]>;

  applyChanges(command: ApplyChanges): Promise<void>;
  saveSpecialOrder(command: SaveSpecialOrder): Promise<void>;
  recordLeftovers(command: RecordLeftovers): Promise<void>;
  changeCatalog(command: ChangeCatalog): Promise<CatalogChange>;
  placePurchase(command: PlacePurchase): Promise<string>;
  receivePurchase(command: ReceivePurchase): Promise<void>;
  undoReceipt(purchaseId: string): Promise<void>;
  cancelPurchase(purchaseId: string): Promise<void>;
  restorePurchase(purchaseId: string): Promise<void>;
  confirmPicking(command: ConfirmPicking): Promise<void>;
  confirmProduction(command: ConfirmProduction): Promise<void>;
  confirmDispatch(command: ConfirmDispatch): Promise<void>;
  reopenLastStep(command: ReopenLastStep): Promise<void>;
}
