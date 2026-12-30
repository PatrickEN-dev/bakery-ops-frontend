import { useState, type ReactNode, type SubmitEvent } from "react";
import { Button } from "@/components/button";
import { DifferenceQuestion, type Difference } from "@/components/difference-question";
import { focusRefusedField } from "@/components/move-focus";
import { Panel } from "@/components/panel";
import { usePanel } from "@/components/side-panel/use-panel";

type StepFormProps = {
  label: string;
  confirmLabel: string;
  effect: string;
  problem?: { text: string; show: () => void };
  differences: Difference[];
  isWaiting: boolean;
  onConfirm: () => void;
  children: ReactNode;
};

export function StepForm({
  label,
  confirmLabel,
  effect,
  problem,
  differences,
  isWaiting,
  onConfirm,
  children,
}: StepFormProps) {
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
            <Button type="submit" focusableWhenDisabled disabled={isWaiting}>
              {confirmLabel}
            </Button>
          </div>
        </Panel>
      </form>
      {isReviewing && (
        <DifferenceQuestion
          description={effect}
          differences={differences}
          confirmLabel={confirmLabel}
          onConfirm={() => {
            setIsReviewing(false);
            onConfirm();
          }}
          onGoBack={() => setIsReviewing(false)}
        />
      )}
    </>
  );
}
