import type { ReactNode, SubmitEvent } from "react";
import { Button } from "@/components/button";

type StepFormProps = {
  problem: string | undefined;
  confirmLabel: string;
  isSaving: boolean;
  onConfirm: () => void;
  children: ReactNode;
};

export function StepForm({ problem, confirmLabel, isSaving, onConfirm, children }: StepFormProps) {
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const refusedField = event.currentTarget.querySelector<HTMLInputElement>("input:invalid");
    if (refusedField) refusedField.focus();
    else onConfirm();
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <p role="status" className="font-semibold text-alert">
        {problem}
      </p>
      {children}
      <Button
        type="submit"
        className="mt-6"
        focusableWhenDisabled
        disabled={problem !== undefined || isSaving}
      >
        {confirmLabel}
      </Button>
    </form>
  );
}
