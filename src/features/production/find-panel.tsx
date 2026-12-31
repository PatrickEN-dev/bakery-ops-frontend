import type { ReactNode } from "react";
import { BreadLossEditor } from "@/components/bread-loss-editor";
import type { BreadLossChange } from "@/components/bread-loss-notice";
import { NEW_ITEM } from "@/components/new-item-button";
import type { BlockedBread } from "@/domain/blocked-bread";
import type { Catalog } from "@/domain/catalog";
import type { NightFloor } from "@/domain/night-floor";
import type { Cart } from "@/domain/oven-program";
import { routesOfTheNight, type Plant } from "@/domain/plant";
import { unitsOf, type ProductionRun, type ProductQuantity } from "@/domain/production-run";
import { describeTrip } from "@/i18n/describe-departure";
import type { Localization } from "@/i18n/localization";
import { BlockedBreadPanel } from "./blocked-bread-panel";
import type { CountedRow } from "./counted-numbers";
import { DepartureEditor } from "./departure-editor";
import { DispatchEditor } from "./dispatch-editor";
import type { DispatchLine } from "./dispatch-lines";
import { DoughPanel } from "./dough-panel";
import type { Notice } from "@/components/notice";
import { panelItems } from "./panel-items";
import type { DepartureLog } from "./route-departure";

type OpenedPanel = {
  item: string | null;
  localization: Localization;
  run: ProductionRun;
  catalog: Catalog;
  plant: Plant;
  floor: NightFloor;
  carts: Cart[];
  lines: DispatchLine[];
  blocked: BlockedBread[];
  log: DepartureLog;
  onDispatched: (rows: CountedRow[]) => void;
  onLossSaved: (change: BreadLossChange) => void;
  onDecided: (notice: Notice) => void;
};

export function findPanel(opened: OpenedPanel): ReactNode {
  const { item, run } = opened;
  if (item === null) return null;
  const record = findRecordPanel(opened);
  if (record) return record;
  if (run.stage === "produced") return findDispatchPanel(opened, run.produced);
  if (run.stage === "dispatched") return null;
  return findDoughPanel(opened) ?? (run.stage === "picked" ? findLossPanel(opened) : null);
}

function findRecordPanel({ item, localization, run, catalog, plant, floor, blocked, log, onDecided }: OpenedPanel) {
  const bread = blocked.find(({ loss }) => panelItems.blockedBread(loss.id) === item);
  if (bread) {
    return (
      <BlockedBreadPanel
        key={item}
        bread={bread}
        products={catalog.products}
        isBeingCounted={run.stage === "picked" && bread.productionDate === run.productionDate}
        onDecided={onDecided}
      />
    );
  }
  if (run.stage !== "produced" && run.stage !== "dispatched") return null;
  const departure = floor.departures.find((one) => panelItems.departure(one) === item);
  const route = routesOfTheNight(plant).find(({ id }) => id === departure?.routeId);
  if (!route || !departure) return null;
  const { deliveryDate } = departure;
  const { deliveryDates } = run;
  const title = describeTrip(localization, { route, routes: plant.routes, deliveryDate, deliveryDates });
  return <DepartureEditor key={item} title={title} departure={departure} log={log} />;
}

function findDoughPanel({ item, run, catalog, plant }: OpenedPanel) {
  const kneaded = catalog.products.find((product) => panelItems.dough(product) === item);
  const units = kneaded ? unitsOf(run.orders, kneaded.id) : 0;
  if (!kneaded || units === 0) return null;
  return (
    <DoughPanel key={kneaded.id} product={kneaded} units={units} ingredients={catalog.ingredients} plant={plant} />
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
