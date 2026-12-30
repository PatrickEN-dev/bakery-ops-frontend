import type { IsoDate } from "@/domain/calendar";
import type { SuggestedPurchase } from "@/domain/purchasing";
import type { Localization } from "./localization";

export function describeDeadline(
  { messages, format }: Localization,
  { orderBy, isDueToday }: Pick<SuggestedPurchase, "orderBy" | "isDueToday">,
  describeDate: (date: IsoDate) => string = format.dateInSentence,
): string {
  return isDueToday ? messages.today : messages.byDate(describeDate(orderBy));
}
