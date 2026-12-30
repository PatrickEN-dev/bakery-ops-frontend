import { addDays } from "@/domain/calendar";
import type { Catalog, CustomerSegment } from "@/domain/catalog";
import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import {
  averageSalesByWeekday,
  customerSalesCents,
  salesByDay,
  salesBySegment,
  strongestWeekday,
  summarizeEarnings,
  trendBetween,
  weekdayAverages,
  weekdayContrast,
} from "@/domain/sales";
import { shareOf, wholePercentages } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { HeatTable } from "./heat-table";
import { LineChart } from "./line-chart";
import { PieChart } from "./pie-chart";
import { WeekdayChart } from "./weekday-chart";

const DAYS_PER_WEEK = 7;

const SEGMENT_COLORS: Record<CustomerSegment, { stroke: string; swatch: string }> = {
  supermarket: { stroke: "stroke-chart-green", swatch: "bg-chart-green" },
  institution: { stroke: "stroke-chart-blue", swatch: "bg-chart-blue" },
  restaurant: { stroke: "stroke-chart-amber", swatch: "bg-chart-amber" },
  hospitality: { stroke: "stroke-chart-sky", swatch: "bg-chart-sky" },
};

type SalesChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function SalesCharts(props: SalesChartsProps) {
  const repeatsWeekdays = props.period.days > DAYS_PER_WEEK;
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-3">
      <DailySales {...props} />
      <SalesBySegment {...props} />
      {repeatsWeekdays ? <WeekdaySales {...props} /> : <SalesByCustomer {...props} />}
      <ProductWeekdays {...props} />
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
      className="wide:col-span-2"
      title={
        trend
          ? text.salesTrend(trend.direction, format.wholePercent(Math.abs(trend.rate)), period.days)
          : text.dailySales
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
  const segments = salesBySegment(recordsIn(history, period), catalog.customers);
  const percentages = wholePercentages(segments.map(({ salesCents }) => salesCents));
  const parts = segments.map(({ segment, salesCents, share }, index) => ({
    id: segment,
    name: messages.segments[segment],
    salesCents,
    share,
    percentage: percentages[index] ?? 0,
    ...SEGMENT_COLORS[segment],
  }));
  const [largest] = parts;
  return (
    <ChartFigure
      title={
        largest && largest.salesCents > 0
          ? text.largestSegment(largest.name, format.wholePercent(largest.percentage / 100))
          : text.segmentSales
      }
      note={text.segmentNote}
      table={{
        columns: [text.customerKind, text.sold, text.share],
        rows: parts.map(({ id, name, salesCents, percentage }) => ({
          id,
          cells: [name, format.wholePrice(salesCents), format.wholePercent(percentage / 100)],
        })),
      }}
    >
      <PieChart parts={parts} />
    </ChartFigure>
  );
}

function WeekdaySales({ history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const weekdays = averageSalesByWeekday(salesByDay(history, period));
  const contrast = weekdayContrast(weekdays);
  return (
    <ChartFigure
      title={
        contrast
          ? text.weekdayContrast(
              format.weekdayName(contrast.strongest.weekday),
              format.wholePercent(contrast.rate),
              format.weekdayName(contrast.weakest.weekday),
            )
          : text.weekdaySales
      }
      note={text.weekdaySalesNote}
      table={{
        columns: [text.day, text.averageSales],
        rows: weekdays.map(({ weekday, averageCents }) => ({
          id: String(weekday),
          cells: [format.weekdayName(weekday), format.wholePrice(averageCents)],
        })),
      }}
    >
      <WeekdayChart weekdays={weekdays} contrast={contrast} />
    </ChartFigure>
  );
}

function SalesByCustomer({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const records = recordsIn(history, period);
  const customers = catalog.customers
    .map(({ id, shortName }) => ({ id, name: shortName, cents: customerSalesCents(records, id) }))
    .toSorted((a, b) => b.cents - a.cents);
  const { salesCents } = summarizeEarnings(records);
  const [best] = customers;
  return (
    <ChartFigure
      title={text.bestCustomer(best?.name ?? "")}
      note={text.customerSalesNote}
      table={{
        columns: [text.customer, text.sold, text.share],
        rows: customers.map(({ id, name, cents }) => ({
          id,
          cells: [name, format.wholePrice(cents), format.percent(shareOf(cents, salesCents))],
        })),
      }}
    >
      <BarList
        bars={customers.map(({ id, name, cents }) => ({
          id,
          name,
          value: format.wholePrice(cents),
          parts: [{ share: shareOf(cents, best?.cents ?? 0), color: "bg-chart-green" }],
        }))}
      />
    </ChartFigure>
  );
}

function ProductWeekdays({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const records = recordsIn(history, period);
  const products = catalog.products.map(({ id, name }) => ({ id, name, averages: weekdayAverages(records, id) }));
  const strongest = strongestWeekday(products.map(({ averages }) => averages));
  const weekdays = products[0]?.averages.map(({ weekday }) => weekday) ?? [];
  return (
    <ChartFigure
      className="wide:col-span-2"
      title={
        strongest
          ? text.strongestWeekday(
              format.weekdayName(strongest.weekday),
              strongest.productCount,
              catalog.products.length,
            )
          : text.productWeekdays
      }
      note={text.productWeekdaysNote}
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
