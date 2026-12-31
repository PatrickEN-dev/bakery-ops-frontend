import { useId } from "react";
import { LineChart } from "@/components/charts/line-chart";
import { cn } from "@/components/cn";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { RowIcon } from "@/components/side-panel/item-row";
import { useNow } from "@/components/use-now";
import { addDays, bakeryDateOf, DAYS_PER_WEEK, type IsoDate, type WorkDays } from "@/domain/calendar";
import { comparableSales, lastClosedPeriod, pairedSales, type ReportedDelivery } from "@/domain/history";
import { summarizeResults } from "@/domain/results";
import { salesByDay } from "@/domain/sales";
import { describeComparedPeriod } from "@/i18n/describe-compared-period";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";

type LastDaysProps = { productionDate: IsoDate; history: ReportedDelivery[]; workDays: WorkDays };

export function LastDays({ productionDate, history, workDays }: LastDaysProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.home;
  const { topics } = messages.results;
  const headingId = useId();
  const chartId = useId();
  const period = lastClosedPeriod(history, productionDate, DAYS_PER_WEEK);
  const answered = comparableSales(history, period);
  const results = summarizeResults(answered, period, pairedSales(history, period));
  const days = salesByDay(answered, period);
  const { salesTrend, lossTrend } = results;
  const isRecent = period.lastDate >= addDays(bakeryDateOf(useNow()), -1);

  const figures = [
    {
      topic: "sales",
      cents: results.salesCents,
      detail: salesTrend && describeTrend(localization, salesTrend),
      isWorse: results.hasSalesDrop,
    },
    {
      topic: "margin",
      cents: results.marginCents,
      detail: text.marginShare(format.wholePercent(results.marginRate)),
      isWorse: false,
    },
    {
      topic: "losses",
      cents: results.lossCents,
      detail: lossTrend && describeTrend(localization, lossTrend),
      isWorse: results.hasLossRise,
    },
  ] as const;

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 px-1 sheet:mb-3 sheet:px-0">
        <h2 id={headingId} className="text-section font-semibold">
          {isRecent
            ? text.lastDays(DAYS_PER_WEEK)
            : messages.nightWatch.daysUntil(DAYS_PER_WEEK, format.dayAndMonth(period.lastDate))}
        </h2>
        <p className="text-soft max-sheet:text-small">{describeComparedPeriod(localization, period, workDays)}</p>
      </div>
      <div className="grid gap-3 sheet:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sheet:gap-4">
        <RowList className="wait-2">
          {figures.map(({ topic, cents, detail, isWorse }) => (
            <li key={topic} className="grid">
              <GuardedLink
                href={`/${language}/results?topic=${topic}&days=${DAYS_PER_WEEK}`}
                className="group/row flex items-center gap-3 rounded-[inherit] px-4 py-3 -outline-offset-2 sheet:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-soft">{topics[topic]} </span>
                  <span className="block text-title">{format.wholePrice(cents)} </span>
                  <span className={cn("block text-note", isWorse ? "font-medium text-alert" : "text-soft")}>
                    {detail}
                  </span>
                </span>
                <RowIcon />
              </GuardedLink>
            </li>
          ))}
        </RowList>
        <Panel aria-labelledby={chartId} className="wait-3 flex flex-col px-4 pt-4 pb-3 sheet:px-6 sheet:pt-5">
          <h3 id={chartId} className="mb-3 text-section font-semibold text-balance">
            {salesTrend
              ? messages.results.salesTrend(
                  salesTrend.direction,
                  format.wholePercent(Math.abs(salesTrend.rate)),
                  DAYS_PER_WEEK,
                )
              : messages.results.dailySales}
          </h3>
          <LineChart days={days} name={messages.results.sold} nameBefore={messages.results.before(DAYS_PER_WEEK)} />
        </Panel>
      </div>
    </section>
  );
}
