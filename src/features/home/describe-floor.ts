import type { FloorAttention } from "@/domain/floor-attention";
import { describeRoute } from "@/i18n/describe-route";
import type { Localization } from "@/i18n/localization";
import type { AttentionRow } from "./attention-row";

export function describeFloor(localization: Localization, attention: FloorAttention): AttentionRow {
  const { messages, format } = localization;
  const text = messages.nightWatch;
  const { oven, stop: stopText, attention: ovenText } = messages.shopFloor;
  const sentenceOf = (names: string[]) => messages.home.names(format.list(names));

  switch (attention.kind) {
    case "stopped": {
      const { stops, ovens } = attention;
      const link = { page: "/production/oven", isUrgent: true } as const;
      const [stop, ...others] = stops;
      if (!stop || others.length > 0) {
        const places = stops.map(({ area, oven: number }) => text.stop.place(area, number, ovens));
        return { fact: text.stop.several(stops.length), reason: sentenceOf(places), ...link };
      }
      return {
        fact: text.stop.since(stop.area, stop.oven, ovens, format.timeOf(stop.startedAt)),
        reason: `${stopText.causes[stop.cause]}.`,
        ...link,
      };
    }
    case "route-late": {
      const { route, routes, minutes, others } = attention;
      const first = oven.routeLate(describeRoute(localization, route, routes), format.duration(minutes));
      return {
        fact: others > 0 ? text.routes.andOthers(first, others) : first,
        reason: whyRouteIsLate(localization, attention),
        page: "/production/oven",
        isUrgent: true,
      };
    }
    case "nothing-written": {
      const time = format.time(attention.since);
      return {
        fact: attention.isNothingWritten ? text.records.nothingSince(time) : text.records.noneOutOfTheOven(time),
        reason: text.records.why,
        page: "/production/oven",
      };
    }
    case "dough-late":
      return {
        fact: text.records.doughLate(attention.carts),
        reason: text.records.firstWasDue(format.time(attention.since)),
        page: "/production/oven",
        isUrgent: true,
      };
    case "not-seen-leaving": {
      const { waiting, routes } = attention;
      const names = waiting.map((route) => describeRoute(localization, route, routes));
      const [name = "", ...others] = names;
      return {
        fact: others.length > 0 ? text.routes.severalShouldHaveLeft(waiting.length) : text.routes.shouldHaveLeft(name),
        reason: others.length > 0 ? `${sentenceOf(names)} ${text.routes.notMarked}` : text.routes.notMarked,
        page: "/production",
      };
    }
    case "carts-held": {
      const { carts } = attention;
      const [first, ...others] = carts;
      const link = { page: "/production/oven", isUrgent: true } as const;
      if (!first || others.length > 0) {
        const names = carts.map(({ cartNumber }) => oven.cart(cartNumber));
        return { fact: ovenText.cartsHeld(carts.length), reason: sentenceOf(names), ...link };
      }
      const { cartNumber, reading } = first;
      return {
        fact: ovenText.cartHeld(oven.cart(cartNumber), format.celsius(reading.celsius)),
        reason: oven.refused[reading.step].advice,
        item: `cart-${cartNumber}`,
        ...link,
      };
    }
    case "rooms": {
      const { readings } = attention;
      const rooms = format.list(readings.map(({ room, celsius }) => text.rooms.at(room, format.celsius(celsius))));
      const [first, ...others] = readings;
      return {
        fact: !first || others.length > 0 ? rooms : text.rooms.withTime(rooms, format.timeOf(first.at)),
        reason: text.rooms.advice,
        page: "/production/oven",
        item: "rooms",
        isUrgent: true,
      };
    }
    case "packing": {
      const { count, oldestMinutes, isTooLong, hasNoFreeRack } = attention;
      const advice = isTooLong ? hasNoFreeRack && text.packing.noneFree : text.packing.packFirst;
      return {
        fact: isTooLong ? text.packing.tooLong(format.duration(oldestMinutes)) : text.packing.noFreeRack,
        reason: [text.packing.cooling(count), advice].filter(Boolean).join(" "),
        page: "/production/oven",
        isUrgent: true,
      };
    }
    case "cold-room-unread":
      return {
        fact: text.rooms.unread(format.duration(attention.minutes)),
        reason: text.rooms.hasDough,
        page: "/production/oven",
        item: "rooms",
      };
  }
}

function whyRouteIsLate(
  { messages, format }: Localization,
  { cart, stoppedMinutes, isOvenStopped }: Extract<FloorAttention, { kind: "route-late" }>,
): string {
  const { oven, stop, ovenNight } = messages.shopFloor;
  const text = messages.nightWatch.routes;
  if (isOvenStopped) return text.untilTheOvenIsBack;
  if (cart) return `${ovenNight.cartLate(oven.cart(cart.number), format.duration(cart.minutes))}.`;
  return stoppedMinutes > 0 ? stop.total(format.duration(stoppedMinutes)) : text.breadIsLate;
}
