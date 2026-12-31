import type { IsoDate } from "@/domain/calendar";
import type { Scoreboard as ScoreboardOfPeriod } from "@/domain/night-results";
import type { PastNight } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
import { CompleteOrders } from "./complete-orders";
import { NightStops } from "./night-stops";
import { Scoreboard } from "./scoreboard";

type ProductionChartsProps = {
  nights: PastNight[];
  board: ScoreboardOfPeriod;
  totalNights: number;
  deliveredUntil: IsoDate;
};

export function ProductionCharts({ nights, board, totalNights, deliveredUntil }: ProductionChartsProps) {
  const text = useLocalization().messages.nightScores;
  if (nights.length === 0) return <p className="px-1 text-soft sheet:px-0">{text.noNights}</p>;
  const countedNights = board.writtenNights > 0 ? board.writtenNights : nights.length;
  const isCountingOthers = nights.length !== countedNights;
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-2">
      <Scoreboard board={board} countedNights={countedNights} totalNights={totalNights} />
      <CompleteOrders
        nights={nights}
        counting={isCountingOthers ? text.counting(nights.length, totalNights) : null}
        deliveredUntil={deliveredUntil}
      />
      <NightStops nights={nights} />
    </div>
  );
}
