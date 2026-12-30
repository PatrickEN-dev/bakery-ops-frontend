import { LineChart } from "@/components/charts/line-chart";
import { findById, type Catalog } from "@/domain/catalog";
import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import { summarizeResults } from "@/domain/results";
import { salesByCustomer, salesByDay, salesByProduct, salesBySegment, trendBetween } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";

type SalesChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function SalesCharts(props: SalesChartsProps) {
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-2">
      <DailySales {...props} />
      <SalesByCustomer {...props} />
      <SalesByProduct {...props} />
    </div>
  );
}

function DailySales({ history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const days = salesByDay(history, period);
  const { salesTrend } = summarizeResults(history, period);
  return (
    <ChartFigure
      className="wide:col-span-2"
      title={
        salesTrend
          ? text.salesTrend(salesTrend.direction, format.wholePercent(Math.abs(salesTrend.rate)), period.days)
          : text.dailySales
      }
      note={text.dailySalesNote}
      table={{
        columns: [text.day, text.sold, text.before(period.days)],
        rows: days.map(({ deliveryDate, salesCents, salesCentsBefore }) => ({
          id: deliveryDate,
          cells: [
            format.weekdayAndDate(deliveryDate),
            format.wholePrice(salesCents),
            format.wholePrice(salesCentsBefore),
          ],
        })),
      }}
    >
      <LineChart days={days} name={text.sold} nameBefore={text.before(period.days)} />
    </ChartFigure>
  );
}

function SalesByCustomer({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const describeChange = useChange();
  const records = recordsIn(history, period);
  const before = salesByCustomer(recordsIn(history, periodBefore(period)), catalog.customers);
  const customers = salesByCustomer(records, catalog.customers).map((sales) => ({
    ...sales,
    name: findById(catalog.customers, sales.customerId).shortName,
    centsBefore: before.find(({ customerId }) => customerId === sales.customerId)?.salesCents ?? 0,
  }));
  const [best] = customers;
  const [largestSegment] = salesBySegment(records, catalog.customers);
  return (
    <ChartFigure
      className="wait-1"
      title={best ? text.bestCustomer(best.name, format.wholePercent(best.share)) : text.customerSales}
      note={
        largestSegment
          ? text.customerSalesNote(messages.segments[largestSegment.segment], format.wholePercent(largestSegment.share))
          : text.customerSales
      }
      table={{
        columns: [text.customer, text.sold, text.before(period.days), text.share],
        rows: customers.map(({ customerId, name, salesCents, centsBefore, share }) => ({
          id: customerId,
          cells: [name, format.wholePrice(salesCents), format.wholePrice(centsBefore), format.percent(share)],
        })),
      }}
    >
      <BarList
        detailHeading={text.change}
        bars={customers.map(({ customerId, name, salesCents, centsBefore }) => ({
          id: customerId,
          name,
          value: format.wholePrice(salesCents),
          detail: describeChange(centsBefore, salesCents),
          parts: [{ share: shareOf(salesCents, best?.salesCents ?? 0), color: "bg-chart-green" }],
        }))}
      />
    </ChartFigure>
  );
}

function SalesByProduct({ catalog, history, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const describeChange = useChange();
  const before = salesByProduct(recordsIn(history, periodBefore(period)));
  const products = salesByProduct(recordsIn(history, period)).map((sales) => ({
    ...sales,
    name: findById(catalog.products, sales.productId).name,
    centsBefore: before.find(({ productId }) => productId === sales.productId)?.salesCents ?? 0,
  }));
  const [best] = products;
  return (
    <ChartFigure
      className="wait-2"
      title={best ? text.bestProduct(best.name, format.wholePercent(best.share)) : text.productSales}
      note={text.productSalesNote}
      table={{
        columns: [text.product, text.units, text.sold, text.before(period.days)],
        rows: products.map(({ productId, name, units, salesCents, centsBefore }) => ({
          id: productId,
          cells: [name, format.units(units), format.wholePrice(salesCents), format.wholePrice(centsBefore)],
        })),
      }}
    >
      <BarList
        detailHeading={text.change}
        bars={products.map(({ productId, name, salesCents, centsBefore }) => ({
          id: productId,
          name,
          value: format.wholePrice(salesCents),
          detail: describeChange(centsBefore, salesCents),
          parts: [{ share: shareOf(salesCents, best?.salesCents ?? 0), color: "bg-chart-green" }],
        }))}
      />
    </ChartFigure>
  );
}

function useChange() {
  const localization = useLocalization();
  return (before: number, now: number) => {
    const trend = trendBetween(before, now);
    return trend ? describeTrend(localization, trend) : undefined;
  };
}
