import type { WorkDays } from "./calendar";
import type { Catalog } from "./catalog";
import { deliveryNotes, notesOfDelivery } from "./delivery-note";
import type { ReportedDelivery } from "./history";
import type { Leftovers } from "./leftovers";
import type { PastNight } from "./past-night";
import { routeOf } from "./plant";
import { catalogOfNight } from "./production-run";

export type ReceivedLots = { productId: string; lots: string[] };

type LotSources = {
  nights: readonly PastNight[];
  catalog: Pick<Catalog, "products" | "ingredients">;
  history: readonly ReportedDelivery[];
  workDays: WorkDays;
};

export function lotsReceived(
  { deliveryDate, customerId }: Omit<Leftovers, "items">,
  { nights, catalog, history, workDays }: LotSources,
): ReceivedLots[] {
  const night = nights.findLast(({ run }) => run.deliveryDates.includes(deliveryDate));
  if (!night) return [];
  const { run, floor, plant, specialOrders } = night;
  const { products } = catalogOfNight(run, catalog);
  const received = run.dispatched.filter((line) => line.customerId === customerId);
  const notes = deliveryNotes(run, products, plant, routeOf(plant, customerId), received, floor.losses);
  return notesOfDelivery(notes, deliveryDate, { deliveryDates: run.deliveryDates, workDays, specialOrders, history })
    .flatMap(({ lines }) => lines)
    .map(({ productId, lots }) => ({ productId, lots: lots.map(({ lot }) => lot) }));
}
