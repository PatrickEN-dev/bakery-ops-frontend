import { Check, X } from "lucide-react";
import { useId } from "react";
import { cn } from "@/components/cn";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import type { Score, Scoreboard as ScoreboardOfPeriod } from "@/domain/night-results";
import { useLocalization } from "@/i18n/localization-provider";

type ScoreboardProps = { board: ScoreboardOfPeriod; countedNights: number; totalNights: number };

export function Scoreboard({ board, countedNights, totalNights }: ScoreboardProps) {
  const { messages, format } = useLocalization();
  const text = messages.nightScores;
  const titleId = useId();
  const { scores, measured, reached, ovenUse, racks } = board;
  const notes: Record<Score["name"], string | null> = {
    "oven-use": text.ovenUse(
      format.wholePercent(ovenUse.running),
      format.wholePercent(ovenUse.pace),
      format.wholePercent(ovenUse.goodBread),
    ),
    "racks-on-time": text.racks(format.units(racks.onTime), format.units(racks.written)),
    "oven-stopped": null,
    "cold-rest": text.coldRest,
    "orders-on-time": null,
    made: null,
  };
  return (
    <Panel aria-labelledby={titleId} className="px-4 pt-4 pb-5 sheet:px-6 sheet:pt-5 wide:col-span-2">
      <h2 id={titleId} className="text-section font-semibold text-balance">
        {measured > 0 ? text.title(reached, measured) : text.notWritten}
      </h2>
      {countedNights < totalNights && (
        <p className="mt-0.5 text-small text-soft">{text.counting(countedNights, totalNights)}</p>
      )}
      <RowList className="mt-4">
        {scores.map((score) => (
          <ScoreRow
            key={score.name}
            score={score}
            notes={[
              notes[score.name],
              score.nights === countedNights ? null : text.counting(score.nights, totalNights),
            ]}
          />
        ))}
      </RowList>
    </Panel>
  );
}

function ScoreRow({ score, notes }: { score: Score; notes: (string | null)[] }) {
  const { messages, format } = useLocalization();
  const text = messages.nightScores;
  const { name, unit, value, isReached } = score;
  const describe = unit === "share" ? format.wholePercent : format.duration;
  const target = text.scores[name].target(describe(score.target));
  const note = notes.filter((part) => part !== null).join(" ");
  const Mark = isReached ? Check : X;
  return (
    <li className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-3.5 py-2.5 sheet:grid-cols-[minmax(0,1fr)_auto_14rem] sheet:gap-x-6 sheet:px-4">
      <div>
        <h3 className="font-medium">{text.scores[name].name}</h3>
        {value !== null && note !== "" && <p className="text-note text-pretty text-soft">{note}</p>}
      </div>
      {value === null ? (
        <p className="text-right text-small text-soft">{text.notWritten}</p>
      ) : (
        <p className="text-right text-figure font-semibold whitespace-nowrap">{describe(value)}</p>
      )}
      {value === null ? (
        <p className="text-small text-soft max-sheet:col-span-2">{text.target(target)}</p>
      ) : (
        <p
          className={cn(
            "flex items-center gap-1.5 text-small max-sheet:col-span-2",
            isReached ? "text-soft" : "font-medium text-alert",
          )}
        >
          <Mark aria-hidden="true" className="size-4 shrink-0" />
          {isReached ? text.onTarget(target) : text.offTarget(target)}
        </p>
      )}
    </li>
  );
}
