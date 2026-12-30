import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { errorCodeOf } from "@/api/api-error";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "../button";
import { cn } from "../cn";
import { focusRefusedField } from "../move-focus";
import { markSavedRow } from "./mark-saved-row";
import type { PanelTexts, PanelValues } from "./panel-draft";
import { usePanelState } from "./panel-provider";
import { PanelBody, SidePanel } from "./side-panel";
import { UnsavedQuestion } from "./unsaved-question";
import { usePanel } from "./use-panel";

type Save = () => Promise<void>;

type EditorPanelProps = {
  title: string;
  description?: ReactNode;
  saveLabel: string;
  problem?: { text: string; show: () => void };
  warning?: string;
  note?: string;
  savesUnchanged?: boolean;
  savedValues?: PanelValues;
  savedTexts?: PanelTexts;
  savedItem?: string;
  question?: (answers: { save: (onSave: Save) => void; goBack: () => void }) => ReactNode;
  onSubmit?: () => void;
  onSave: Save;
  children: ReactNode;
};

export function EditorPanel({
  title,
  description,
  saveLabel,
  problem,
  warning,
  note,
  savesUnchanged = false,
  savedValues = {},
  savedTexts = {},
  savedItem,
  question,
  onSubmit,
  onSave,
  children,
}: EditorPanelProps) {
  const { messages } = useLocalization();
  const panel = usePanel();
  const { setDraft, setDeparture } = usePanelState();
  const form = useRef<HTMLFormElement>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [shownProblem, setShownProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (saveValues: Save) => saveValues(),
    meta: { showsOwnError: true },
    onSuccess: () => {
      panel.finish();
      const item = savedItem ?? panel.item;
      if (item !== null) void markSavedRow(item);
    },
    onError: (error) => {
      if (errorCodeOf(error) === "stale-values") panel.seeEntries({ changes: savedValues, texts: savedTexts });
      panel.keepEditing();
    },
  });

  useEffect(
    () => () => {
      setDraft(null);
      setDeparture(null);
    },
    [setDraft, setDeparture],
  );

  const refusal = save.error ? messages.errors[errorCodeOf(save.error)] : warning;
  const alert = problem && problem.text === shownProblem ? problem.text : refusal;

  function submit() {
    if (onSubmit) flushSync(onSubmit);
    if (focusRefusedField(form.current)) {
      panel.keepEditing();
      return;
    }
    if (problem) {
      setShownProblem(problem.text);
      panel.keepEditing();
      problem.show();
      return;
    }
    if (!panel.hasChanges && !savesUnchanged) panel.finish();
    else if (question) setIsAsking(true);
    else save.mutate(onSave);
  }

  return (
    <>
      <SidePanel title={title} description={description}>
        <form
          ref={form}
          noValidate
          aria-label={title}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <PanelBody>{children}</PanelBody>
          <div className="grid gap-3 border-t border-line-soft px-4 py-3 sheet:px-6 sheet:pb-6 wide:px-8">
            <p role="status" className={cn("font-medium empty:hidden", alert ? "text-alert" : "text-soft")}>
              {alert ?? note}
            </p>
            <div className="grid grid-cols-[auto_1fr] gap-3">
              <Button variant="secondary" onClick={panel.finish}>
                {messages.shell.cancel}
              </Button>
              <Button type="submit" focusableWhenDisabled disabled={save.isPending}>
                {saveLabel}
              </Button>
            </div>
          </div>
        </form>
      </SidePanel>
      {panel.isLeaving && !isAsking && (
        <UnsavedQuestion
          saveLabel={saveLabel}
          onSave={submit}
          onDiscard={panel.finish}
          onKeepEditing={panel.keepEditing}
        />
      )}
      {isAsking &&
        question?.({
          save(answer) {
            setIsAsking(false);
            save.mutate(answer);
          },
          goBack() {
            setIsAsking(false);
            panel.keepEditing();
          },
        })}
    </>
  );
}
