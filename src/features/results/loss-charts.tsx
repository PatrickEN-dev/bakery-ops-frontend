import { Button, buttonStyles } from "@/components/button";
import { ChartKey } from "@/components/charts/chart-key";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { datesIn, periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import {
  averageDailyLossCents,
  haveEvenLosses,
  lossChange,
  lossesByCustomer,
  lossesByDay,
  lossesByProduct,
  summarizeLosses,
  worstLossDay,
  type DailyLoss,
  type ProductLoss,
} from "@/domain/losses";
import { lossesByCause, type PastLoss } from "@/domain/night-floor";
import { shareOf } from "@/domain/share";
import type { StoreroomLoss } from "@/domain/storeroom-losses";
import { lossCauseNames } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { DayLosses } from "./day-losses";
import { LOSS_COLORS } from "./loss-colors";
import { LossColumns } from "./loss-columns";
import { LossPath } from "./loss-path";
import { StoreroomLossChart } from "./storeroom-loss-chart";

type LossChartsProps = {
  catalog: Catalog;
  history: DeliveryRecord[];
  paired: DeliveryRecord[];
  pastLosses: PastLoss[];
  storeroomLosses: StoreroomLoss[];
  period: Period;
};

export function LossCharts({ catalog, history, paired, pastLosses, storeroomLosses, period }: LossChartsProps) {
  const { item } = usePanel();
  const records = recordsIn(history, period);
  const days = lossesByDay(records);
  const dates = datesIn(period);
  const opened = days.find(({ deliveryDate }) => deliveryDate === item);
  const recordsOfOpened = records.filter(({ deliveryDate }) => deliveryDate === opened?.deliveryDate);
  const namedLosses = (some: DeliveryRecord[]) =>
    lossesByProduct(some).map((loss) => ({ ...loss, name: findById(catalog.products, loss.productId).name }));
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-2">
      <LossPath records={records} />
      <DailyLosses
        days={days}
        change={lossChange(
          lossesByDay(recordsIn(paired, period)),
          lossesByDay(recordsIn(paired, periodBefore(period))),
        )}
        periodDays={period.days}
      />
      <LossesByCustomer catalog={catalog} records={records} />
      <LossesByProduct products={namedLosses(records)} />
      <LossesByCause losses={pastLosses.filter(({ deliveryDate }) => dates.includes(deliveryDate))} />
      <StoreroomLossChart
        catalog={catalog}
        losses={storeroomLosses.filter(({ occurredOn }) => occurredOn >= (dates[0] ?? period.lastDate))}
      />
      {opened && (
        <DayLosses date={opened.deliveryDate} records={recordsOfOpened} products={namedLosses(recordsOfOpened)} />
      )}
    </div>
  );
}

type DailyLossesProps = { days: DailyLoss[]; change: ReturnType<typeof lossChange>; periodDays: number };

function DailyLosses({ days, change, periodDays }: DailyLossesProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const panel = usePanel();
  const worst = worstLossDay(days);
  const indexOf = (date: IsoDate | null | undefined) => days.findIndex(({ deliveryDate }) => deliveryDate === date);
  const openedIndex = indexOf(panel.item);
  const averageCents = averageDailyLossCents(days);
  return (
    <ChartFigure
      className="wait-1 wide:col-span-2"
      title={
        change
          ? text.lossTrend(
              change.trend.direction,
              format.wholePercent(Math.abs(change.trend.rate)),
              periodDays,
              change.decisiveDate && format.dayAndMonth(change.decisiveDate),
            )
          : text.dailyLosses
      }
      note={!worst || haveEvenLosses(days) ? text.evenLosses : text.worstDay(format.dayAndMonth(worst.deliveryDate))}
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
        averageLabel={text.average(format.wholePrice(averageCents))}
        averageCents={averageCents}
        highlightedIndex={openedIndex >= 0 ? openedIndex : Math.max(0, indexOf(worst?.deliveryDate))}
        actionFor={(date) => (
          <Button variant="quiet" {...panel.triggerFor(date)}>
            {text.seeProductsOfTheDay}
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
      className="wait-3"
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
  const { language, messages, format } = useLocalization();
  const text = messages.results;
  const customers = lossesByCustomer(records, catalog.customers)
    .filter(({ salesLossCents }) => salesLossCents > 0)
    .map((loss) => ({ ...loss, name: findById(catalog.customers, loss.customerId).shortName }));
  const [largest] = customers;
  const largestCents = largest?.salesLossCents ?? 0;
  const totalCents = summarizeLosses(records).salesLossCents;
  return (
    <ChartFigure
      className="wait-2"
      title={text.mostLeftCustomer(largest?.name ?? "", format.wholePercent(shareOf(largestCents, totalCents)))}
      note={text.customerLossNote}
      table={{
        columns: [text.customer, text.lost, text.unsold],
        rows: customers.map(({ customerId, name, salesLossRate, salesLossCents }) => ({
          id: customerId,
          cells: [name, format.price(salesLossCents), format.percent(salesLossRate)],
        })),
      }}
    >
      <BarList
        bars={customers.map(({ customerId, name, salesLossCents }) => ({
          id: customerId,
          name,
          value: format.wholePrice(salesLossCents),
          parts: [{ share: shareOf(salesLossCents, largestCents), color: LOSS_COLORS.customers }],
        }))}
      />
      <GuardedLink
        href={`/${language}/orders/leftovers`}
        className={`${buttonStyles.link} -mb-3 mt-1 self-start text-small text-soft`}
      >
        {text.recordLeftovers}
      </GuardedLink>
    </ChartFigure>
  );
}

function LossesByCause({ losses }: { losses: PastLoss[] }) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.loss;
  const names = lossCauseNames(localization);
  const causes = lossesByCause(losses);
  const [largest] = causes;
  return (
    <ChartFigure
      className="wait-4 wide:col-span-2"
      title={largest ? text.whyChart(names[largest.cause]) : text.whyHeading}
      note={messages.results.productLossNote}
      table={{
        columns: [text.reason, messages.results.units, messages.results.lost],
        rows: causes.map(({ cause, units, lossCents }) => ({
          id: cause,
          cells: [names[cause], format.units(units), format.price(lossCents)],
        })),
      }}
    >
      <BarList
        bars={causes.map(({ cause, lossCents }) => ({
          id: cause,
          name: names[cause],
          value: format.wholePrice(lossCents),
          parts: [{ share: shareOf(lossCents, largest?.lossCents ?? 0), color: LOSS_COLORS.bakery }],
        }))}
      />
    </ChartFigure>
  );
}
