import { Button } from "@/components/button";
import { ChartKey } from "@/components/charts/chart-key";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { datesIn, periodBefore, recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import {
  averageDailyLossCents,
  haveEvenLosses,
  lossChange,
  lossesByDay,
  lossesByProduct,
  worstLossDay,
  type DailyLoss,
  type ProductLoss,
} from "@/domain/losses";
import { lossesByCause, type PastLoss } from "@/domain/night-floor";
import { aboveRecipes, nightsIn, nightThatDelivered } from "@/domain/night-results";
import type { PastNight } from "@/domain/past-night";
import { shareOf } from "@/domain/share";
import type { StoreroomLoss } from "@/domain/storeroom-losses";
import { describeLossCauses } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { ABOVE_RECIPES, AboveRecipesPanel } from "./above-recipes";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { DayLosses, type DayFacts } from "./day-losses";
import { LOSS_COLORS } from "./loss-colors";
import { LossColumns } from "./loss-columns";
import { LossPath } from "./loss-path";
import { LossesByCause } from "./losses-by-cause";
import { LossesByCustomer } from "./losses-by-customer";
import { NightLink } from "./night-link";
import { StoreroomLossChart } from "./storeroom-loss-chart";

const CAUSES_IN_THE_NOTE = 2;

type LossChartsProps = {
  catalog: Catalog;
  history: DeliveryRecord[];
  paired: DeliveryRecord[];
  pastLosses: PastLoss[];
  storeroomLosses: StoreroomLoss[];
  pastNights: PastNight[];
  period: Period;
  counting: string | null;
};

export function LossCharts(props: LossChartsProps) {
  const { catalog, history, paired, pastLosses, storeroomLosses, pastNights, period, counting } = props;
  const { item } = usePanel();
  const above = aboveRecipes(nightsIn(pastNights, period));
  const records = recordsIn(history, period);
  const days = lossesByDay(records);
  const dates = datesIn(period);
  const opened = days.find(({ deliveryDate }) => deliveryDate === item);
  const recordsOfOpened = records.filter(({ deliveryDate }) => deliveryDate === opened?.deliveryDate);
  const namedLosses = (some: DeliveryRecord[]) =>
    lossesByProduct(some).map((loss) => ({ ...loss, name: findById(catalog.products, loss.productId).name }));
  const factsOfDay = (date: IsoDate): DayFacts => ({
    causes: lossesByCause(pastLosses.filter(({ deliveryDate }) => deliveryDate === date)),
    madeOn: nightThatDelivered(pastNights, date)?.run.productionDate ?? null,
  });
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-2">
      <LossPath records={records} above={above} counting={counting} />
      <DailyLosses
        days={days}
        change={lossChange(
          lossesByDay(recordsIn(paired, period)),
          lossesByDay(recordsIn(paired, periodBefore(period))),
        )}
        periodDays={period.days}
        factsOfDay={factsOfDay}
      />
      <StoreroomLossChart
        catalog={catalog}
        losses={storeroomLosses.filter(({ occurredOn }) => occurredOn >= (dates[0] ?? period.lastDate))}
      />
      <LossesByProduct products={namedLosses(records)} />
      <LossesByCustomer catalog={catalog} records={records} period={period} />
      <LossesByCause losses={pastLosses} period={period} />
      {item === ABOVE_RECIPES && <AboveRecipesPanel above={above} ingredients={catalog.ingredients} />}
      {opened && (
        <DayLosses
          date={opened.deliveryDate}
          records={recordsOfOpened}
          products={namedLosses(recordsOfOpened)}
          facts={factsOfDay(opened.deliveryDate)}
        />
      )}
    </div>
  );
}

type DailyLossesProps = {
  days: DailyLoss[];
  change: ReturnType<typeof lossChange>;
  periodDays: number;
  factsOfDay: (date: IsoDate) => DayFacts;
};

function DailyLosses({ days, change, periodDays, factsOfDay }: DailyLossesProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.results;
  const panel = usePanel();
  const worst = worstLossDay(days);
  const outstanding = haveEvenLosses(days) ? null : worst;
  const { causes, madeOn } = outstanding ? factsOfDay(outstanding.deliveryDate) : { causes: [], madeOn: null };
  const mainCauses = causes.slice(0, CAUSES_IN_THE_NOTE);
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
      note={
        outstanding
          ? [
              text.worstDay(format.dayAndMonth(outstanding.deliveryDate)),
              ...(mainCauses.length > 0
                ? [messages.nightScores.worstDayCauses(describeLossCauses(localization, mainCauses))]
                : []),
            ].join(" ")
          : text.evenLosses
      }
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
          <Button variant="link" {...panel.triggerFor(date)}>
            {text.seeProductsOfTheDay}
          </Button>
        )}
      />
      {madeOn && <NightLink productionDate={madeOn} className="mt-1 -mb-3" />}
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
      className="wait-3 wide:col-span-2"
      title={text.mostLostProduct(largest?.name ?? "", format.wholePercent(shareOf(largestCents, totalCents)))}
      note={text.productLossNote}
      table={{
        columns: [
          text.product,
          text.produced,
          text.sold,
          text.lostInTheBakery,
          text.leftWithCustomers,
          text.lost,
          messages.closedNights.lostRate,
        ],
        wideOnlyColumns: [text.lostInTheBakery, text.leftWithCustomers, text.lost],
        rows: products.map(({ productId, name, ...loss }) => ({
          id: productId,
          cells: [
            name,
            format.units(loss.producedUnits),
            format.units(loss.soldUnits),
            format.wholePrice(loss.productionLossCents),
            format.wholePrice(loss.salesLossCents),
            format.wholePrice(loss.totalLossCents),
            format.percent(loss.lostRate),
          ],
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
