import { addDays, DAYS_PER_WEEK } from "@/domain/calendar";
import { findById, type Catalog, type CustomerSegment } from "@/domain/catalog";
import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import {
  averageSalesByWeekday,
  salesByCustomer,
  salesByDay,
  salesByProduct,
  salesBySegment,
  summarizeEarnings,
  trendBetween,
  weekdayContrast,
} from "@/domain/sales";
import { shareOf, wholePercentages } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { LineChart } from "./line-chart";
import { PieChart } from "./pie-chart";
import { WeekdayChart } from "./weekday-chart";

const SEGMENT_COLORS: Record<CustomerSegment, { stroke: string; swatch: string }> = {
  supermarket: { stroke: "stroke-chart-green", swatch: "bg-chart-green" },
  institution: { stroke: "stroke-chart-blue", swatch: "bg-chart-blue" },
  restaurant: { stroke: "stroke-chart-amber", swatch: "bg-chart-amber" },
  hospitality: { stroke: "stroke-chart-sky", swatch: "bg-chart-sky" },
};

type SalesChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

type CustomersProps = SalesChartsProps & { className: string };

export function SalesCharts(props: SalesChartsProps) {
  const repeatsWeekdays = props.period.days > DAYS_PER_WEEK;
  const customersWidth = repeatsWeekdays ? "wide:col-span-2" : "wide:col-span-3";
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-6">
      <DailySales {...props} />
      <SalesByProduct {...props} />
      <SalesBySegment {...props} className={customersWidth} />
      <SalesByCustomer {...props} className={customersWidth} />
      {repeatsWeekdays && <WeekdaySales {...props} />}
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
      className="wide:col-span-4"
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

function SalesByProduct({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const products = salesByProduct(recordsIn(history, period)).map((sales) => ({
    ...sales,
    name: findById(catalog.products, sales.productId).name,
  }));
  const [best] = products;
  return (
    <ChartFigure
      className="wide:col-span-2"
      title={best ? text.bestProduct(best.name, format.wholePercent(best.share)) : text.productSales}
      note={text.productSalesNote}
      table={{
        columns: [text.product, text.units, text.sold, text.share],
        rows: products.map(({ productId, name, units, salesCents, share }) => ({
          id: productId,
          cells: [name, format.units(units), format.wholePrice(salesCents), format.percent(share)],
        })),
      }}
    >
      <BarList
        bars={products.map(({ productId, name, salesCents }) => ({
          id: productId,
          name,
          value: format.wholePrice(salesCents),
          parts: [{ share: shareOf(salesCents, best?.salesCents ?? 0), color: "bg-chart-green" }],
        }))}
      />
    </ChartFigure>
  );
}

function SalesBySegment({ catalog, history, period, className }: CustomersProps) {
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
      className={className}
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

function SalesByCustomer({ catalog, history, period, className }: CustomersProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const customers = salesByCustomer(recordsIn(history, period), catalog.customers).map((sales) => ({
    ...sales,
    name: findById(catalog.customers, sales.customerId).shortName,
  }));
  const [best] = customers;
  return (
    <ChartFigure
      className={className}
      title={best ? text.bestCustomer(best.name, format.wholePercent(best.share)) : text.customerSales}
      note={text.customerSalesNote}
      table={{
        columns: [text.customer, text.sold, text.share],
        rows: customers.map(({ customerId, name, salesCents, share }) => ({
          id: customerId,
          cells: [name, format.wholePrice(salesCents), format.percent(share)],
        })),
      }}
    >
      <BarList
        bars={customers.map(({ customerId, name, salesCents }) => ({
          id: customerId,
          name,
          value: format.wholePrice(salesCents),
          parts: [{ share: shareOf(salesCents, best?.salesCents ?? 0), color: "bg-chart-green" }],
        }))}
      />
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
      className="wide:col-span-2"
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
      <WeekdayChart weekdays={weekdays} strongestWeekday={contrast?.strongest.weekday ?? null} />
    </ChartFigure>
  );
}
