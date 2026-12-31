import type { ReactNode } from "react";
import { BreadLossEditor } from "@/components/bread-loss-editor";
import type { BreadLossChange } from "@/components/bread-loss-notice";
import { NEW_ITEM } from "@/components/new-item-button";
import type { Notice } from "@/components/notice";
import type { BlockedBread } from "@/domain/blocked-bread";
import type { Catalog } from "@/domain/catalog";
import { doughRecordOf, doughSheet } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import { isNightWorking, type NightFloor } from "@/domain/night-floor";
import type { Cart } from "@/domain/oven-program";
import type { Plant } from "@/domain/plant";
import { unitsOf, type ProductionRun, type ProductQuantity } from "@/domain/production-run";
import { describeTrip } from "@/i18n/describe-departure";
import type { Localization } from "@/i18n/localization";
import { BlockedBreadPanel } from "./blocked-bread-panel";
import type { CountedRow } from "./counted-numbers";
import { DepartureEditor } from "./departure-editor";
import { DispatchEditor } from "./dispatch-editor";
import type { DispatchLine } from "./dispatch-lines";
import { describePieceWeight } from "./describe-dough";
import { DoughEditor } from "./dough-editor";
import { DoughPanel } from "./dough-panel";
import { panelItems } from "./panel-items";
import type { DepartureLog } from "./route-departure";

export type DoughNotice = Notice & { productId: string };

type OpenedPanel = {
  item: string | null;
  localization: Localization;
  run: ProductionRun;
  catalog: Catalog;
  plant: Plant;
  floor: NightFloor;
  carts: Cart[];
  doughs: PlannedDough[];
  doughNotice: DoughNotice | null;
  lines: DispatchLine[];
  blocked: BlockedBread[];
  logs: DepartureLog[];
  onDispatched: (rows: CountedRow[]) => void;
  onLossSaved: (change: BreadLossChange) => void;
  onDoughChanged: (notice: DoughNotice | null) => void;
  onDecided: (notice: Notice) => void;
};

export function findPanel(opened: OpenedPanel): ReactNode {
  const { item, run } = opened;
  if (item === null) return null;
  const record = findBlockedBreadPanel(opened) ?? findDeparturePanel(opened);
  if (record) return record;
  if (run.stage === "dispatched") return null;
  if (run.stage === "produced") return findLossPanel(opened) ?? findDispatchPanel(opened, run.produced);
  if (run.stage === "open") return findDoughPanel(opened);
  return findDoughEditor(opened) ?? findDoughPanel(opened) ?? findLossPanel(opened);
}

function findBlockedBreadPanel({ item, run, catalog, blocked, onDecided }: OpenedPanel) {
  const bread = blocked.find(({ loss }) => panelItems.blockedBread(loss.id) === item);
  if (!bread) return null;
  return (
    <BlockedBreadPanel
      key={item}
      bread={bread}
      products={catalog.products}
      isBeingCounted={isNightWorking(run) && bread.productionDate === run.productionDate}
      onDecided={onDecided}
    />
  );
}

function findDeparturePanel({ item, localization, logs }: OpenedPanel) {
  const written = logs.flatMap((log) => log.departures.map((departure) => ({ log, departure })));
  const opened = written.find(({ departure }) => panelItems.departure(departure) === item);
  const route = opened?.log.routes.find(({ id }) => id === opened.departure.routeId);
  if (!opened || !route) return null;
  const { log, departure } = opened;
  const { routes, deliveryDates } = log;
  const title = describeTrip(localization, { route, routes, deliveryDate: departure.deliveryDate, deliveryDates });
  return <DepartureEditor key={item} title={title} departure={departure} log={log} />;
}

function findDoughEditor({ item, localization, run, catalog, plant, floor, doughs, onDoughChanged }: OpenedPanel) {
  const dough = doughs.find((planned) => panelItems.madeDough(planned) === item);
  const product = catalog.products.find(({ id }) => id === dough?.productId);
  if (!dough || !product) return null;
  return (
    <DoughEditor
      key={item}
      product={product}
      dough={dough}
      record={doughRecordOf(floor.doughs, dough)}
      pieceWeight={describePieceWeight(localization, doughSheet(product, unitsOf(run.orders, product.id), plant))}
      productionDate={run.productionDate}
      onSaved={(notice) => onDoughChanged({ ...notice, productId: product.id })}
    />
  );
}

function findDoughPanel({ item, run, catalog, plant, floor, doughs, doughNotice, onDoughChanged }: OpenedPanel) {
  const kneaded = catalog.products.find((product) => panelItems.dough(product) === item);
  const units = kneaded ? unitsOf(run.orders, kneaded.id) : 0;
  if (!kneaded || units === 0) return null;
  return (
    <DoughPanel
      key={kneaded.id}
      product={kneaded}
      units={units}
      ingredients={catalog.ingredients}
      plant={plant}
      productionDate={run.productionDate}
      planned={doughs.filter(({ productId }) => productId === kneaded.id)}
      records={floor.doughs}
      isBeingMade={run.stage === "picked"}
      notice={doughNotice?.productId === kneaded.id ? doughNotice : null}
      onUndone={() => onDoughChanged(null)}
    />
  );
}

function findLossPanel({ item, floor, carts, onLossSaved }: OpenedPanel) {
  const loss = floor.losses.find(({ id }) => id === item) ?? null;
  const cart = carts.find(({ number }) => panelItems.lossOfCart(number) === item);
  if (!loss && !cart && item !== NEW_ITEM) return null;
  return (
    <BreadLossEditor
      key={item}
      loss={loss}
      cart={cart}
      losesWholeCart={cart !== undefined}
      onSaved={(before, after) => onLossSaved({ before, after })}
    />
  );
}

function findDispatchPanel({ item, catalog, lines, onDispatched }: OpenedPanel, produced: ProductQuantity[]) {
  const customer = catalog.customers.find(({ id }) => id === item);
  if (customer) {
    return (
      <DispatchEditor
        key={customer.id}
        title={customer.shortName}
        lines={lines.filter(({ order }) => order.customerId === customer.id)}
        nameOf={({ product }) => product.name}
        products={catalog.products}
        onSaved={onDispatched}
      />
    );
  }
  const product = catalog.products.find(({ id }) => id === item);
  if (!product) return null;
  return (
    <DispatchEditor
      key={product.id}
      title={product.name}
      lines={lines.filter(({ order }) => order.productId === product.id)}
      nameOf={({ customer: { shortName } }) => shortName}
      products={catalog.products}
      produced={produced.find(({ productId }) => productId === product.id)}
      onSaved={onDispatched}
    />
  );
}
