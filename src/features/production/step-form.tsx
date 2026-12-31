import { useState, type ReactNode, type SubmitEvent } from "react";
import { Button } from "@/components/button";
import { DifferenceQuestion, type Difference } from "@/components/difference-question";
import { focusRefusedField } from "@/components/move-focus";
import { Panel } from "@/components/panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { rememberSigner, signerOfThisBrowser } from "@/components/signer";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { SignatureField } from "./signature-field";

type StepFormProps = {
  label: string;
  confirmLabel: string;
  effect: string;
  problem?: { text: string; show: () => void };
  question?: (answers: { goOn: () => void; goBack: () => void }) => ReactNode;
  differences: Difference[];
  isWaiting: boolean;
  onConfirm: (signedBy: string) => void;
  children: ReactNode;
};

export function StepForm({
  label,
  confirmLabel,
  effect,
  problem,
  question,
  differences,
  isWaiting,
  onConfirm,
  children,
}: StepFormProps) {
  const panel = usePanel();
  const isSheetLayout = useSheetLayout();
  const [asking, setAsking] = useState<"question" | "differences" | null>(null);
  const [signer, setSigner] = useState(signerOfThisBrowser);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (focusRefusedField(event.currentTarget)) return;
    if (panel.hasChanges) panel.close();
    else if (problem) problem.show();
    else if (question) setAsking("question");
    else review();
  }

  function review() {
    if (differences.length > 0) setAsking("differences");
    else confirm();
  }

  function confirm() {
    setAsking(null);
    onConfirm(signer);
  }

  const goBack = () => setAsking(null);

  const signature = (
    <SignatureField
      value={signer}
      onChange={(name) => {
        setSigner(name);
        rememberSigner(name);
      }}
    />
  );

  return (
    <>
      <form noValidate aria-label={label} onSubmit={handleSubmit} className="max-w-180">
        <Panel>
          {children}
          {!isSheetLayout && <div className="border-t border-line-soft px-4 py-1.5">{signature}</div>}
          <div className="bottom-tab-bar z-7 grid items-center gap-x-6 gap-y-2 rounded-b-panel border-t border-line-soft bg-white px-4 py-3 sheet:bottom-0 sheet:grid-cols-[1fr_auto] sheet:px-5 sheet:py-4 [@media(min-height:30rem)]:sticky">
            <div className="grid gap-2">
              <p role="status" className={problem ? "font-medium text-alert" : "text-soft"}>
                {problem?.text ?? effect}
              </p>
              {isSheetLayout && signature}
            </div>
            <Button type="submit" focusableWhenDisabled disabled={isWaiting}>
              {confirmLabel}
            </Button>
          </div>
        </Panel>
      </form>
      {asking === "question" && question?.({ goOn: review, goBack })}
      {asking === "differences" && (
        <DifferenceQuestion
          description={effect}
          differences={differences}
          confirmLabel={confirmLabel}
          onConfirm={confirm}
          onGoBack={goBack}
        />
      )}
    </>
  );
}
