import { completeOrders } from "@/domain/night-results";
import type { PastNight } from "@/domain/past-night";
import { shareOf, wholeShareOf } from "@/domain/share";
import { describeRoute } from "@/i18n/describe-route";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";

export function CompleteOrders({ nights }: { nights: PastNight[] }) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.closedNights;
  const { orders, complete, departures, onTime, routes } = completeOrders(nights);
  if (orders === 0) return null;
  const hasDepartures = departures > 0;
  const countOf = (count: number, total: number) => text.countOf(format.units(count), format.units(total));
  const rateOf = (count: number, total: number) => format.wholePercent(wholeShareOf(count, total));
  const allRoutes = routes.map(({ route }) => route);
  const rows = routes.map(({ route, ...own }) => ({
    id: route.id,
    name: describeRoute(localization, route, allRoutes),
    complete: countOf(own.complete, own.orders),
    completeRate: rateOf(own.complete, own.orders),
    completeShare: shareOf(own.complete, own.orders),
    onTime: own.departures > 0 ? countOf(own.onTime, own.departures) : "",
  }));
  return (
    <ChartFigure
      className="wait-3 wide:col-span-2"
      title={complete === orders ? text.everyOrderComplete : text.completeOrders(rateOf(complete, orders))}
      note={[
        text.completeOrdersNote(nights.length),
        ...(hasDepartures ? [text.leftOnTime(countOf(onTime, departures))] : []),
      ].join(" ")}
      table={{
        columns: [text.route, text.complete, text.completeRate, ...(hasDepartures ? [text.onTime] : [])],
        rows: rows.map((row) => ({
          id: row.id,
          cells: [row.name, row.complete, row.completeRate, ...(hasDepartures ? [row.onTime] : [])],
        })),
      }}
    >
      <BarList
        valueHeading={text.complete}
        detailHeading={hasDepartures ? text.onTime : undefined}
        bars={rows.map((row) => ({
          id: row.id,
          name: row.name,
          value: row.completeRate,
          detail: row.onTime,
          parts: [{ share: row.completeShare, color: "bg-chart-brown" }],
        }))}
      />
    </ChartFigure>
  );
}
