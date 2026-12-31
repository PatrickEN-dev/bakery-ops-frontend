import type { IsoDate } from "@/domain/calendar";
import type { Departure } from "@/domain/night-floor";
import type { Route } from "@/domain/plant";
import { describeRoute } from "./describe-route";
import type { Localization } from "./localization";

type Trip = { route: Route; routes: readonly Route[]; deliveryDate: IsoDate; deliveryDates: readonly IsoDate[] };

export function describeDeparture({ messages, format }: Localization, { at, driver }: Departure): string {
  const text = messages.shopFloor.nightRecords.departure;
  return driver === "" ? text.at(format.timeOf(at)) : text.atWith(format.timeOf(at), driver);
}

export function describeTrip(localization: Localization, { route, routes, deliveryDate, deliveryDates }: Trip): string {
  const { messages, format } = localization;
  const name = describeRoute(localization, route, routes);
  if (deliveryDates.length === 1) return name;
  return messages.shopFloor.nightRecords.departure.ofDay(name, format.weekdayInSentence(deliveryDate));
}
