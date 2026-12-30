import { ActionCard } from "@/components/action-card";
import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { summarizeRunLosses, type ProductionRun } from "@/domain/production-run";
import { stockCoverage, type IngredientNeed } from "@/domain/purchasing";
import { ingredientsInSentence } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";

type NextStepProps = { run: ProductionRun; needs: IngredientNeed[] };

export function NextStep({ run, needs }: NextStepProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.nextBake;

  if (run.stage === "dispatched") {
    const { lossCents } = summarizeRunLosses(run.produced, run.dispatched);
    return (
      <p className="px-1 text-soft sheet:px-0">
        {text.closed(format.price(lossCents))}{" "}
        <GuardedLink href={`/${language}/charts?topic=losses`} className={`${buttonStyles.link} text-ink`}>
          {text.seeLosses}
        </GuardedLink>
      </p>
    );
  }

  const short = needs.filter(({ packsToBuy }) => run.stage === "open" && packsToBuy > 0);
  const [firstShort] = short;
  if (!firstShort) {
    return (
      <ActionCard title={messages.dayClose.tasks[run.stage]} description={text.taskNotes[run.stage]}>
        <GuardedLink href={`/${language}/day-close`} className={buttonStyles.onAction}>
          {run.stage === "open" ? text.start : text.continue}
        </GuardedLink>
      </ActionCard>
    );
  }

  const isEnoughForThisBake = short.every(({ balanceGrams, runGrams }) => balanceGrams >= runGrams);
  const coverage = short.length === 1 ? stockCoverage(firstShort) : null;
  const describeShortage = () => {
    if (!isEnoughForThisBake) return text.notEnoughForThisBake;
    return coverage ? messages.lasts(coverage.lastingDays, coverage.neededDays) : text.shortThisWeek;
  };
  return (
    <>
      <ActionCard
        title={messages.isMissing(short.length, ingredientsInSentence(localization, short))}
        description={describeShortage()}
      >
        <GuardedLink href={`/${language}/inventory`} className={buttonStyles.onAction}>
          {text.seePurchase}
        </GuardedLink>
      </ActionCard>
      {isEnoughForThisBake && (
        <GuardedLink
          href={`/${language}/day-close`}
          className={`${buttonStyles.quiet} justify-self-start px-1 max-sheet:hidden sheet:px-6`}
        >
          {text.pickAnyway}
        </GuardedLink>
      )}
    </>
  );
}
