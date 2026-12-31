import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import { isAccepted, isRoomRight, type DoughRecord, type RoomReading } from "@/domain/night-floor";
import { lotOf } from "@/domain/oven-program";
import { salesOfNight, shortDeliveries, type PastNight } from "@/domain/past-night";
import { totalGrams, totalUnits } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";
import { nameOfReceiver } from "@/i18n/name-of-receiver";
import type { Fact } from "./fact-list";

export function describeTime({ messages, format }: Localization, productionDate: IsoDate, at: string): string {
  const date = format.bakeryDate(at);
  const time = format.timeOf(at);
  return date < productionDate ? messages.nightHistory.onWeekday(format.weekdayInSentence(date), time) : time;
}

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

export function describeBlockedBread(
  { messages, format }: Localization,
  { run: { productionDate }, floor }: PastNight,
  products: readonly Product[],
): Fact[] {
  const { decided, notDecided } = messages.nightHistory.blocked;
  const { outcomes } = messages.shopFloor.nightRecords.blocked;
  return floor.losses
    .filter(({ destination }) => destination === "held")
    .map(({ productId, units, cartNumber, decision }) => ({
      label: messages.specialOrders.itemUnits(findById(products, productId).name, format.units(units)),
      note: messages.shopFloor.oven.lot(lotOf(productionDate, cartNumber ?? undefined)),
      value: decision ? decided(outcomes[decision.outcome], format.moment(decision.at)) : notDecided,
    }));
}

export function describeDoughs(
  localization: Localization,
  { run: { productionDate }, floor }: PastNight,
  products: readonly Product[],
): { title: string; facts: Fact[] } {
  const { messages, format } = localization;
  const text = messages.nightHistory;
  const isRight = ({ celsius }: Pick<DoughRecord, "celsius">) => isAccepted({ step: "dough", celsius });
  const describe = ({ productId, number, celsius, pieceGrams, by, at }: DoughRecord): Fact => {
    const time = describeTime(localization, productionDate, at);
    const made = by === "" ? time : text.madeBy(time, by);
    return {
      label: text.dough(findById(products, productId).name, number),
      note: pieceGrams === null ? made : text.pieces(made, format.units(pieceGrams)),
      value: isRight({ celsius }) ? format.celsius(celsius) : text.wrongReading(format.celsius(celsius)),
    };
  };
  const doughs = floor.doughs.toSorted((a, b) => a.at.localeCompare(b.at));
  return {
    title: text.doughs(doughs.length, doughs.filter((dough) => !isRight(dough)).length),
    facts: doughs.map(describe),
  };
}

export function describeWrongReadings(
  localization: Localization,
  { run: { productionDate } }: PastNight,
  readings: readonly RoomReading[],
): Fact[] {
  const { messages, format } = localization;
  return readings
    .filter((reading) => !isRoomRight(reading))
    .map(({ celsius, at }) => ({
      label: describeTime(localization, productionDate, at),
      value: messages.nightHistory.wrongReading(format.celsius(celsius)),
    }));
}

export function describeStops(
  localization: Localization,
  { run: { productionDate }, floor }: PastNight,
): { title: string; facts: Fact[] } {
  const { messages, format } = localization;
  const text = messages.nightHistory;
  const { areas } = messages.shopFloor.nightRecords.cleaning;
  const { causes } = messages.shopFloor.stop;
  const total = floor.stops.reduce((sum, { minutes }) => sum + (minutes ?? 0), 0);
  return {
    title: total > 0 ? text.stops(format.duration(total)) : messages.shopFloor.stop.list,
    facts: floor.stops.map(({ area, oven, cause, startedAt, minutes }) => ({
      label: text.stopAt(oven === null ? areas[area] : text.ovenNumber(oven), causes[cause]),
      note: describeTime(localization, productionDate, startedAt),
      value: minutes === null ? text.noRestart : format.duration(minutes),
    })),
  };
}

export function describeLateOrders(
  localization: Localization,
  { floor, specialOrders }: PastNight,
  { products, customers }: Catalog,
): { title: string; facts: Fact[] } {
  const { messages, format } = localization;
  const text = messages.nightHistory;
  const facts = floor.lateOrders.flatMap(({ customerId, productId, before, after, at }): Fact[] => {
    const product = products.find(({ id }) => id === productId);
    if (!product) return [];
    return [
      {
        label: nameOfReceiver(localization, customerId, customers, specialOrders),
        note: text.changedAt(product.name, format.timeOf(at)),
        value: text.fromTo(format.units(before), format.units(after)),
      },
    ];
  });
  return { title: text.lateOrders(facts.length), facts };
}
