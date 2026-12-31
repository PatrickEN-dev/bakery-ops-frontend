import type { Period } from "@/domain/history";
import { causesCompared, lossesByDestination, lossesIn } from "@/domain/losses";
import type { PastLoss } from "@/domain/night-floor";
import { shareOf } from "@/domain/share";
import { describeLossDestinations, lossCauseNames } from "@/i18n/describe-loss";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { LOSS_COLORS } from "./loss-colors";

type LossesByCauseProps = { losses: PastLoss[]; period: Period };

export function LossesByCause({ losses, period }: LossesByCauseProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.loss;
  const names = lossCauseNames(localization);
  const causes = causesCompared(losses, period);
  const [largest] = causes;
  if (!largest) return null;
  return (
    <ChartFigure
      className="wait-4"
      title={text.whyChart(names[largest.cause])}
      note={messages.results.productLossNote}
      table={{
        columns: [text.reason, messages.results.units, messages.results.lost, messages.results.before(period.days)],
        rows: causes.map(({ cause, units, lossCents, lossCentsBefore }) => ({
          id: cause,
          cells: [names[cause], format.units(units), format.wholePrice(lossCents), format.wholePrice(lossCentsBefore)],
        })),
      }}
    >
      <BarList
        detailHeading={messages.results.change}
        showsDetailOnPhones
        bars={causes.map(({ cause, lossCents, trend }) => ({
          id: cause,
          name: names[cause],
          value: format.wholePrice(lossCents),
          detail: trend ? describeTrend(localization, trend) : undefined,
          parts: [{ share: shareOf(lossCents, largest.lossCents), color: LOSS_COLORS.bakery }],
        }))}
      />
      <p className="mt-4 text-small text-pretty text-soft">
        {messages.nightScores.whereItWent(
          describeLossDestinations(localization, lossesByDestination(lossesIn(losses, period))),
        )}
      </p>
    </ChartFigure>
  );
}
