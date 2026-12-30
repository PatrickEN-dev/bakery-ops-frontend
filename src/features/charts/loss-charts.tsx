import type { Catalog } from "@/domain/catalog";
import { recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import { customerLoss, lossesByDay, summarizeLosses, worstLossDay } from "@/domain/losses";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { ColumnChart } from "./column-chart";

const EVEN_LOSSES = 1.5;

type LossChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function LossCharts({ catalog, history, period }: LossChartsProps) {
  const records = recordsIn(history, period);
  return (
    <div className="grid gap-3 sheet:gap-4 desk:grid-cols-2">
      <DailyLosses records={records} />
      <LossesByProduct catalog={catalog} records={records} />
      <LossesByCustomer catalog={catalog} records={records} />
    </div>
  );
}

type RecordsProps = { catalog: Catalog; records: DeliveryRecord[] };

function DailyLosses({ records }: Pick<RecordsProps, "records">) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const days = lossesByDay(records);
  const worst = worstLossDay(days);
  return (
    <ChartFigure
      className="desk:col-span-2"
      title={
        worst && worst.timesTheAverage >= EVEN_LOSSES
          ? text.worstDay(format.dayAndMonth(worst.deliveryDate), format.times(worst.timesTheAverage))
          : text.evenLosses
      }
      note={text.dailyLossNote}
      table={{
        columns: [text.day, text.lostInTheBakery, text.leftWithCustomers],
        rows: days.map(({ deliveryDate, productionLossCents, salesLossCents }) => ({
          id: deliveryDate,
          cells: [
            format.weekdayAndDate(deliveryDate),
            format.price(productionLossCents),
            format.price(salesLossCents),
          ],
        })),
      }}
    >
      <ColumnChart
        days={days.map(({ deliveryDate, productionLossCents, salesLossCents }) => ({
          date: deliveryDate,
          lowerCents: productionLossCents,
          upperCents: salesLossCents,
        }))}
        lowerName={text.lostInTheBakery}
        upperName={text.leftWithCustomers}
        highlightedIndex={Math.max(
          0,
          days.findIndex(({ deliveryDate }) => deliveryDate === worst?.deliveryDate),
        )}
      />
    </ChartFigure>
  );
}

function LossesByProduct({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const products = catalog.products
    .map(({ id, name }) => ({
      id,
      name,
      ...summarizeLosses(records.filter(({ productId }) => productId === id)),
    }))
    .toSorted((a, b) => b.totalLossCents - a.totalLossCents);
  const [largest] = products;
  return (
    <ChartFigure
      title={text.mostLostProduct(largest?.name ?? "")}
      note={text.productLossNote}
      table={{
        columns: [text.product, text.lostInTheBakery, text.leftWithCustomers, text.lost],
        rows: products.map(({ id, name, productionLossRate, salesLossRate, totalLossCents }) => ({
          id,
          cells: [
            name,
            format.percent(productionLossRate),
            format.percent(salesLossRate),
            format.price(totalLossCents),
          ],
        })),
      }}
    >
      <BarList
        bars={products.map(({ id, name, totalLossCents }) => ({
          id,
          name,
          value: format.wholePrice(totalLossCents),
          parts: [{ share: shareOf(totalLossCents, largest?.totalLossCents ?? 0), color: "bg-chart-blue" }],
        }))}
      />
    </ChartFigure>
  );
}

function LossesByCustomer({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const averageRate = summarizeLosses(records).salesLossRate;
  const customers = catalog.customers
    .map(({ id, shortName }) => ({ id, name: shortName, ...customerLoss(records, id) }))
    .toSorted((a, b) => b.salesLossRate - a.salesLossRate);
  const [largest] = customers;
  const largestRate = largest?.salesLossRate ?? 0;
  return (
    <ChartFigure
      title={text.mostLeftCustomer(largest?.name ?? "")}
      note={text.customerLossNote}
      table={{
        columns: [text.customer, text.share, text.lost],
        rows: customers.map(({ id, name, salesLossRate, salesLossCents }) => ({
          id,
          cells: [name, format.percent(salesLossRate), format.price(salesLossCents)],
        })),
      }}
    >
      <BarList
        reference={{
          share: shareOf(averageRate, largestRate),
          label: text.average(format.percent(averageRate)),
        }}
        bars={customers.map(({ id, name, salesLossRate }) => ({
          id,
          name,
          value: format.percent(salesLossRate),
          parts: [
            {
              share: shareOf(salesLossRate, largestRate),
              color: salesLossRate > averageRate ? "bg-chart-amber" : "bg-chart-context",
            },
          ],
        }))}
      />
    </ChartFigure>
  );
}
