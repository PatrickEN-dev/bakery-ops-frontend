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
      <Panel>
        {children}
        <div className="bottom-tab-bar z-7 grid gap-x-4 gap-y-2 border-t border-line bg-white px-4 py-2.5 sheet:bottom-0 sheet:grid-cols-[1fr_auto] sheet:items-center sheet:rounded-b-panel sheet:py-3 [@media(min-height:30rem)]:sticky">
          <div role="status">{problem && <AlertNotice>{problem}</AlertNotice>}</div>
          <Button type="submit" focusableWhenDisabled disabled={problem !== undefined || isSaving}>
            {confirmLabel}
          </Button>
        </div>
      </Panel>
    </form>
  );
}
