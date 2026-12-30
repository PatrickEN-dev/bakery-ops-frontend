import { addDays } from "@/domain/calendar";
import type { Catalog, CustomerSegment } from "@/domain/catalog";
import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import {
  customerSalesCents,
  salesByDay,
  salesBySegment,
  strongestWeekday,
  summarizeEarnings,
  trendBetween,
  weekdayAverages,
} from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { ChartFigure } from "./chart-figure";
import { DonutChart } from "./donut-chart";
import { HeatTable } from "./heat-table";
import { LineChart } from "./line-chart";

const SEGMENT_COLORS: Record<CustomerSegment, { stroke: string; swatch: string }> = {
  supermarket: { stroke: "stroke-chart-green", swatch: "bg-chart-green" },
  institution: { stroke: "stroke-chart-blue", swatch: "bg-chart-blue" },
  restaurant: { stroke: "stroke-chart-amber", swatch: "bg-chart-amber" },
  hospitality: { stroke: "stroke-chart-sky", swatch: "bg-chart-sky" },
};

type SalesChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function SalesCharts(props: SalesChartsProps) {
  return (
    <div className="grid gap-3 sheet:gap-4 desk:grid-cols-[2fr_1fr]">
      <DailySales {...props} />
      <SalesBySegment {...props} />
      <WeekdaySales {...props} />
    </div>
  );
}

function DailySales({ history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const before = periodBefore(period);
  const salesBefore = new Map(
    salesByDay(history, before).map(({ deliveryDate, salesCents }) => [deliveryDate, salesCents]),
  );
  const days = salesByDay(history, period).map(({ deliveryDate, salesCents }) => ({
    date: deliveryDate,
    cents: salesCents,
    centsBefore: salesBefore.get(addDays(deliveryDate, -period.days)) ?? 0,
  }));
  const trend = trendBetween(
    summarizeEarnings(recordsIn(history, before)).salesCents,
    summarizeEarnings(recordsIn(history, period)).salesCents,
  );
  return (
    <ChartFigure
      title={
        trend ? text.salesTrend(trend.direction, format.percent(Math.abs(trend.rate)), period.days) : text.dailySales
      }
      note={text.dailySalesNote}
      table={{
        columns: [text.day, text.now, text.before(period.days)],
        rows: days.map(({ date, cents, centsBefore }) => ({
          id: date,
          cells: [format.weekdayAndDate(date), format.wholePrice(cents), format.wholePrice(centsBefore)],
        })),
      }}
    >
      <LineChart days={days} name={text.now} nameBefore={text.before(period.days)} />
    </ChartFigure>
  );
}

function SalesBySegment({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const records = recordsIn(history, period);
  const parts = salesBySegment(records, catalog.customers).map(({ segment, salesCents, share }) => ({
    id: segment,
    name: messages.segments[segment],
    cents: salesCents,
    share,
    ...SEGMENT_COLORS[segment],
  }));
  const [largest] = parts;
  const [bestCustomer] = catalog.customers
    .map(({ id, shortName }) => ({ shortName, cents: customerSalesCents(records, id) }))
    .toSorted((a, b) => b.cents - a.cents);
  if (!largest || !bestCustomer) return null;
  const { salesCents } = summarizeEarnings(records);
  return (
    <ChartFigure
      title={text.largestSegment(largest.name, format.wholePercent(largest.share))}
      note={text.bestCustomer(
        bestCustomer.shortName,
        format.wholePercent(shareOf(bestCustomer.cents, salesCents)),
      )}
    >
      <DonutChart parts={parts} />
    </ChartFigure>
  );
}

function WeekdaySales({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const records = recordsIn(history, period);
  const products = catalog.products.map(({ id, name }) => ({
    id,
    name,
    averages: weekdayAverages(records, id),
  }));
  const strongest = strongestWeekday(products.map(({ averages }) => averages));
  const weekdays = products[0]?.averages.map(({ weekday }) => weekday) ?? [];
  return (
    <ChartFigure
      className="desk:col-span-2"
      title={
        strongest
          ? text.strongestWeekday(
              format.weekdayName(strongest.weekday),
              strongest.productCount,
              catalog.products.length,
            )
          : text.weekdaySales
      }
      note={text.weekdaySalesNote}
    >
      <HeatTable
        rowHeader={text.product}
        columns={weekdays.map(format.shortWeekday)}
        rows={products.map(({ id, name, averages }) => ({
          id,
          name,
          cells: averages.map(({ units, ratioToAverage }) => ({ value: format.units(units), ratioToAverage })),
        }))}
      />
    </ChartFigure>
  );
}
