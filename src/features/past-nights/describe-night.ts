import { findById, type Catalog } from "@/domain/catalog";
import { LOSS_CAUSES } from "@/domain/night-floor";
import { salesOfNight, shortDeliveries, type PastNight } from "@/domain/past-night";
import { quantitiesBeyond, totalGrams, totalUnits } from "@/domain/production-run";
import { lossCauseNames } from "@/i18n/describe-loss";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";
import { nameOfReceiver } from "@/i18n/name-of-receiver";
import type { Fact } from "./fact-list";

export function describePath(
  localization: Localization,
  { run: { picked, produced, losses = [], dispatched } }: PastNight,
  { products }: Catalog,
  { sold, withoutAnswer }: ReturnType<typeof salesOfNight>,
): Fact[] {
  const { messages, format } = localization;
  const text = messages.pastNights;
  const isSoldKnown = totalUnits(sold) > 0 && withoutAnswer === 0;
  return [
    { label: text.picked, value: messages.kilograms(format.kilograms(totalGrams(picked))) },
    { label: text.made, value: describeQuantities(localization, [...produced, ...losses], products) },
    { label: text.shipped, value: describeQuantities(localization, dispatched, products) },
    ...(isSoldKnown ? [{ label: text.sold, value: describeQuantities(localization, sold, products) }] : []),
  ];
}

export function describeWhoGotLess(
  localization: Localization,
  { run, specialOrders }: PastNight,
  { products, customers }: Catalog,
): Fact[] {
  const { messages, format } = localization;
  return shortDeliveries(run).map(({ customerId, missing }) => ({
    label: nameOfReceiver(localization, customerId, customers, specialOrders),
    value: format.list(
      missing.map(({ productId, units }) =>
        messages.specialOrders.itemUnits(findById(products, productId).name, format.units(units)),
      ),
    ),
  }));
}

export function describeLosses(
  localization: Localization,
  { run: { produced, losses = [], dispatched } }: PastNight,
  { products }: Catalog,
): Fact[] {
  const causeNames = lossCauseNames(localization);
  const known = LOSS_CAUSES.map((cause) => ({
    label: causeNames[cause],
    lost: losses.filter((loss) => loss.cause === cause),
  }));
  return [...known, { label: causeNames["left-over"], lost: quantitiesBeyond(produced, dispatched) }]
    .filter(({ lost }) => lost.length > 0)
    .toSorted((a, b) => totalUnits(b.lost) - totalUnits(a.lost))
    .map(({ label, lost }) => ({ label, value: describeQuantities(localization, lost, products) }));
}

export function describeStops({ messages, format }: Localization, { floor }: PastNight): Fact[] {
  return floor.stops.map(({ cause, startedAt, minutes }) => ({
    label: `${format.timeOf(startedAt)} ${messages.shopFloor.stop.causes[cause]}`,
    value: format.duration(minutes ?? 0),
  }));
}
