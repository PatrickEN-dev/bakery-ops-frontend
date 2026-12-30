import { buttonStyles } from "@/components/button";
import { cn } from "@/components/cn";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { StepMarker } from "@/components/step-marker";
import { nightSteps, type NightStep } from "@/domain/night-steps";
import { unbakedUnits } from "@/domain/production-run";
import { missingToPick, type Forecast } from "@/domain/purchasing";
import { describeFinishedStep } from "@/i18n/describe-finished-step";
import { describeUnits } from "@/i18n/describe-units";
import { useLocalization } from "@/i18n/localization-provider";

export function NightProgress({ forecast }: { forecast: Forecast }) {
  const localization = useLocalization();
  const { language, messages } = localization;
  const text = messages.home;
  const { run } = forecast;
  const waitsForStock = missingToPick(forecast).length > 0;

  const noteOf = (step: NightStep) => {
    if (waitsForStock) return text.waitForStock;
    const missing = run.stage === "produced" ? unbakedUnits(run.orders, run.produced) : 0;
    return missing > 0 ? text.whoGetsLess(missing, describeUnits(localization, missing)) : text.stepNotes[step];
  };

  return (
    <ol
      aria-label={messages.production.steps}
      className="grid divide-line-soft overflow-hidden rounded-panel bg-white max-sheet:divide-y sheet:grid-cols-3 sheet:divide-x"
    >
      {nightSteps(run.stage).map(({ step, state }, index) => {
        const name = messages.production.tasks[step];
        if (state === "current") {
          return (
            <li
              key={step}
              aria-current="step"
              className="flex flex-wrap items-center gap-x-4 gap-y-3 bg-action p-4 text-white sheet:grid sheet:content-between sheet:gap-5 sheet:p-5"
            >
              <span className="min-w-36 flex-1">
                <span className="block text-section font-semibold">{name}</span>
                <span className="block text-note text-pretty text-on-action sheet:mt-0.5 sheet:text-body">
                  {noteOf(step)}
                </span>
              </span>
              <GuardedLink
                href={waitsForStock ? `/${language}/inventory` : `/${language}/production`}
                className={cn(buttonStyles.onAction, "sheet:justify-self-start")}
              >
                {waitsForStock && text.seeInventory}
                {!waitsForStock && (step === "open" ? text.start : text.continue)}
              </GuardedLink>
            </li>
          );
        }
        const isDone = state === "done";
        return (
          <li key={step} className="flex items-start gap-3 px-4 py-3.5 sheet:p-5">
            <StepMarker position={index + 1} state={state} />
            <span className="min-w-0 flex-1">
              <span className={cn("block sheet:text-section", isDone ? "font-medium" : "text-soft")}>{name}</span>
              <span className="block text-soft">
                {isDone ? describeFinishedStep(localization, run, step) : messages.production.toDo}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
