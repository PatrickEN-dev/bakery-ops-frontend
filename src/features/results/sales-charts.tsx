import { LineChart } from "@/components/charts/line-chart";
import { findById, type Catalog } from "@/domain/catalog";
import { periodBefore, recordsIn, recordsOfCustomer, type DeliveryRecord, type Period } from "@/domain/history";
import type { PastNight } from "@/domain/past-night";
import { summarizeResults } from "@/domain/results";
import { salesByCustomer, salesByDay, salesByProduct, salesBySegment } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { CompleteOrders } from "./complete-orders";

type SalesChartsProps = { catalog: Catalog; history: DeliveryRecord[]; paired: DeliveryRecord[]; period: Period };

export function SalesCharts({ nights, ...props }: SalesChartsProps & { nights: PastNight[] }) {
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-2">
      <DailySales {...props} />
      <SalesByCustomer {...props} />
      <SalesByProduct {...props} />
      <CompleteOrders nights={nights} />
    </div>
  );
}

function DailySales({ history, paired, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const days = salesByDay(history, period);
  const { salesTrend } = summarizeResults(history, period, paired);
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

function SalesByCustomer({ catalog, history, paired, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const describeChange = useChange(paired, period, recordsOfCustomer);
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
        bars={customers.map(({ customerId, name, salesCents }) => ({
          id: customerId,
          name,
          value: format.wholePrice(salesCents),
          detail: describeChange(customerId),
          parts: [{ share: shareOf(salesCents, best?.salesCents ?? 0), color: "bg-chart-brown" }],
        }))}
      />
    </ChartFigure>
  );
}

function SalesByProduct({ catalog, history, paired, period }: SalesChartsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const describeChange = useChange(paired, period, (records, id) =>
    records.filter(({ productId }) => productId === id),
  );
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
        bars={products.map(({ productId, name, salesCents }) => ({
          id: productId,
          name,
          value: format.wholePrice(salesCents),
          detail: describeChange(productId),
          parts: [{ share: shareOf(salesCents, best?.salesCents ?? 0), color: "bg-chart-brown" }],
        }))}
      />
    </ChartFigure>
  );
}

function useChange(
  paired: DeliveryRecord[],
  period: Period,
  recordsOf: (records: DeliveryRecord[], id: string) => DeliveryRecord[],
) {
  const localization = useLocalization();
  return (id: string) => {
    const { salesTrend } = summarizeResults(recordsOf(paired, id), period);
    return salesTrend ? describeTrend(localization, salesTrend) : undefined;
  };
}
