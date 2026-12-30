import { Button } from "@/components/button";
import { ChartKey } from "@/components/charts/chart-key";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import {
  averageDailyLossCents,
  customerLoss,
  haveEvenLosses,
  lossChange,
  lossesByDay,
  lossesByProduct,
  summarizeLosses,
  worstLossDay,
  type DailyLoss,
  type ProductLoss,
} from "@/domain/losses";
import type { Trend } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { DayLosses } from "./day-losses";
import { LOSS_COLORS } from "./loss-colors";
import { LossColumns } from "./loss-columns";

type LossChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function LossCharts({ catalog, history, period }: LossChartsProps) {
  const { item } = usePanel();
  const records = recordsIn(history, period);
  const days = lossesByDay(records);
  const opened = days.find(({ deliveryDate }) => deliveryDate === item);
  const recordsOfOpened = records.filter(({ deliveryDate }) => deliveryDate === opened?.deliveryDate);
  const namedLosses = (some: DeliveryRecord[]) =>
    lossesByProduct(some).map((loss) => ({ ...loss, name: findById(catalog.products, loss.productId).name }));
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-2">
      <DailyLosses
        days={days}
        daysBefore={lossesByDay(recordsIn(history, periodBefore(period)))}
        periodDays={period.days}
        summary={summarizeLosses(records)}
      />
      <LossesByCustomer catalog={catalog} records={records} />
      <LossesByProduct products={namedLosses(records)} />
      {opened && (
        <DayLosses date={opened.deliveryDate} records={recordsOfOpened} products={namedLosses(recordsOfOpened)} />
      )}
    </div>
  );
}

type DailyLossesProps = {
  days: DailyLoss[];
  daysBefore: DailyLoss[];
  periodDays: number;
  summary: ReturnType<typeof summarizeLosses>;
};

function DailyLosses({ days, daysBefore, periodDays, summary }: DailyLossesProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const panel = usePanel();
  const worst = worstLossDay(days);
  const indexOf = (date: IsoDate | null | undefined) => days.findIndex(({ deliveryDate }) => deliveryDate === date);
  const openedIndex = indexOf(panel.item);
  const averageCents = averageDailyLossCents(days);
  const change = lossChange(days, daysBefore);
  const decisive = change?.decisiveDay;
  const rateOf = (trend: Trend) => format.wholePercent(Math.abs(trend.rate));
  const dayNote = () => {
    if (decisive) {
      const { deliveryDate, trendWithout } = decisive;
      return text.ordinaryLoss(format.dayAndMonth(deliveryDate), trendWithout.direction, rateOf(trendWithout));
    }
    if (!worst || haveEvenLosses(days)) return text.evenLosses;
    return text.worstDay(format.dayAndMonth(worst.deliveryDate));
  };
  return (
    <ChartFigure
      className="wide:col-span-2"
      title={
        change
          ? text.lossTrend(
              change.trend.direction,
              rateOf(change.trend),
              periodDays,
              decisive ? format.dayAndMonth(decisive.deliveryDate) : null,
            )
          : text.dailyLosses
      }
      note={`${text.unsoldShare(
        format.percent(summary.unsoldRate),
        format.wholePrice(summary.productionLossCents),
        format.wholePrice(summary.salesLossCents),
      )} ${dayNote()}`}
      table={{
        columns: [text.day, text.lostInTheBakery, text.leftWithCustomers],
        rows: days.map(({ deliveryDate, productionLossCents, salesLossCents }) => ({
          id: deliveryDate,
          cells: [format.weekdayAndDate(deliveryDate), format.price(productionLossCents), format.price(salesLossCents)],
        })),
      }}
    >
      <LossColumns
        days={days}
        averageLabel={
          daysBefore.length > 0
            ? text.averageAndBefore(
                format.wholePrice(averageCents),
                format.wholePrice(averageDailyLossCents(daysBefore)),
              )
            : text.average(format.wholePrice(averageCents))
        }
        averageCents={averageCents}
        highlightedIndex={openedIndex >= 0 ? openedIndex : Math.max(0, indexOf(worst?.deliveryDate))}
        actionFor={(date) => (
          <Button variant="quiet" {...panel.triggerFor(date)}>
            {text.seeBreadsOfTheDay}
          </Button>
        )}
      />
    </ChartFigure>
  );
}

function LossesByProduct({ products }: { products: (ProductLoss & { name: string })[] }) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const [largest] = products;
  const largestCents = largest?.totalLossCents ?? 0;
  const totalCents = products.reduce((total, { totalLossCents }) => total + totalLossCents, 0);
  return (
    <ChartFigure
      title={text.mostLostProduct(largest?.name ?? "", format.wholePercent(shareOf(largestCents, totalCents)))}
      note={text.productLossNote}
      table={{
        columns: [text.product, text.lostInTheBakery, text.leftWithCustomers, text.lost],
        rows: products.map(({ productId, name, productionLossCents, salesLossCents, totalLossCents }) => ({
          id: productId,
          cells: [name, format.price(productionLossCents), format.price(salesLossCents), format.price(totalLossCents)],
        })),
      }}
    >
      <ChartKey
        entries={[
          { name: text.lostInTheBakery, swatch: LOSS_COLORS.bakery },
          { name: text.leftWithCustomers, swatch: LOSS_COLORS.customers },
        ]}
      />
      <BarList
        bars={products.map(({ productId, name, productionLossCents, salesLossCents, totalLossCents }) => ({
          id: productId,
          name,
          value: format.wholePrice(totalLossCents),
          parts: [
            { share: shareOf(productionLossCents, largestCents), color: LOSS_COLORS.bakery },
            { share: shareOf(salesLossCents, largestCents), color: LOSS_COLORS.customers },
          ],
        }))}
      />
    </ChartFigure>
  );
}

function LossesByCustomer({ catalog, records }: { catalog: Catalog; records: DeliveryRecord[] }) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const averageRate = summarizeLosses(records).salesLossRate;
  const customers = catalog.customers
    .map(({ id, shortName }) => ({ id, name: shortName, ...customerLoss(records, id) }))
    .toSorted((a, b) => b.salesLossRate - a.salesLossRate);
  const [largest] = customers;
  const largestRate = largest?.salesLossRate ?? 0;
  return (
    <ChartFigure
      title={text.mostLeftCustomer(largest?.name ?? "", format.percent(largestRate))}
      note={text.customerLossNote}
      table={{
        columns: [text.customer, text.unsold, text.lost],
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
