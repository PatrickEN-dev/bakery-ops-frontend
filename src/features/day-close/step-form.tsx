import type { ReactNode, SubmitEvent } from "react";
import { AlertNotice } from "@/components/alert-notice";
import { Button } from "@/components/button";
import { Panel } from "@/components/panel";

type StepFormProps = {
  label: string;
  problem?: string;
  confirmLabel: string;
  isSaving: boolean;
  onConfirm: () => void;
  children: ReactNode;
};

export function StepForm({ label, problem, confirmLabel, isSaving, onConfirm, children }: StepFormProps) {
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const refusedField = event.currentTarget.querySelector<HTMLInputElement>("input[aria-invalid=true]");
    if (refusedField) {
      refusedField.closest("details")?.setAttribute("open", "");
      refusedField.focus();
    } else {
      onConfirm();
    }
  }

  return (
    <form noValidate aria-label={label} onSubmit={handleSubmit}>
      <div role="status" className="max-sheet:sticky max-sheet:top-0 max-sheet:z-8">
        {problem && <AlertNotice className="mb-3">{problem}</AlertNotice>}
      </div>
      <Panel>
        {children}
        <div className="sticky bottom-[calc(3.8125rem+max(0rem,env(safe-area-inset-bottom)))] z-3 grid border-t border-line bg-white px-4 py-2.5 sheet:bottom-0 sheet:justify-items-end sheet:rounded-b-panel sheet:py-3">
          <Button type="submit" focusableWhenDisabled disabled={problem !== undefined || isSaving}>
            {confirmLabel}
          </Button>
        </div>
      </Panel>
    </form>
  );
}
