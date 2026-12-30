import { useState, type ReactNode, type SubmitEvent } from "react";
import { Button } from "@/components/button";
import { focusRefusedField } from "@/components/move-focus";
import { Panel } from "@/components/panel";
import { QuestionDialog } from "@/components/question-dialog";
import { usePanel } from "@/components/side-panel/use-panel";
import { useLocalization } from "@/i18n/localization-provider";

export type StepDifference = { name: string; now: string; expected: string };

type StepFormProps = {
  label: string;
  confirmLabel: string;
  effect: string;
  problem?: { text: string; show: () => void };
  differences: StepDifference[];
  isSaving: boolean;
  onConfirm: () => void;
  children: ReactNode;
};

export function StepForm({
  label,
  confirmLabel,
  effect,
  problem,
  differences,
  isSaving,
  onConfirm,
  children,
}: StepFormProps) {
  const { messages } = useLocalization();
  const text = messages.dayClose;
  const panel = usePanel();
  const [isReviewing, setIsReviewing] = useState(false);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (focusRefusedField(event.currentTarget)) return;
    if (panel.hasChanges) panel.close();
    else if (problem) problem.show();
    else if (differences.length > 0) setIsReviewing(true);
    else onConfirm();
  }

  return (
    <>
      <form noValidate aria-label={label} onSubmit={handleSubmit} className="max-w-180">
        <Panel>
          {children}
          <div className="bottom-tab-bar z-7 grid items-center gap-x-6 gap-y-2 rounded-b-panel border-t border-line-soft bg-white px-4 py-3 sheet:bottom-0 sheet:grid-cols-[1fr_auto] sheet:px-5 sheet:py-4 [@media(min-height:30rem)]:sticky">
            <p role="status" className={problem ? "font-medium text-alert" : "text-soft"}>
              {problem?.text ?? effect}
            </p>
            <Button type="submit" focusableWhenDisabled disabled={isSaving}>
              {confirmLabel}
            </Button>
          </div>
        </Panel>
      </form>
      {isReviewing && (
        <QuestionDialog
          title={text.reviewTitle(differences.length)}
          description={effect}
          details={
            <ul className="mt-3 divide-y divide-line-soft border-y border-line-soft">
              {differences.map(({ name, now, expected }) => (
                <li key={name} className="flex min-h-12 items-center justify-between gap-4">
                  {name}
                  <span className="text-right">
                    <b>{now}</b>
                    <span className="block text-note text-soft">{messages.previously(expected)}</span>
                  </span>
                </li>
              ))}
            </ul>
          }
          onCancel={() => setIsReviewing(false)}
        >
          <Button
            onClick={() => {
              setIsReviewing(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
          <Button variant="secondary" onClick={() => setIsReviewing(false)}>
            {text.goBack}
          </Button>
        </QuestionDialog>
      )}
    </>
  );
}
