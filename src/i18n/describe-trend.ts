import type { Trend } from "@/domain/sales";
import type { Localization } from "./localization";

export function describeTrend({ messages, format }: Localization, trend: Trend): string {
  return messages.trend(trend.direction, format.wholePercent(Math.abs(trend.rate)));
}
