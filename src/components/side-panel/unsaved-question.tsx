import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "../button";
import { QuestionDialog } from "../question-dialog";

type UnsavedQuestionProps = {
  saveLabel: string;
  onSave: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
};

export function UnsavedQuestion({ saveLabel, onSave, onDiscard, onKeepEditing }: UnsavedQuestionProps) {
  const { unsaved } = useLocalization().messages;
  return (
    <QuestionDialog title={unsaved.title} description={unsaved.description} onCancel={onKeepEditing}>
      <Button
        onClick={({ currentTarget }) => {
          currentTarget.closest("dialog")?.close();
          onSave();
        }}
      >
        {saveLabel}
      </Button>
      <Button variant="secondary" onClick={onDiscard}>
        {unsaved.discard}
      </Button>
      <Button variant="link" onClick={onKeepEditing} className="justify-center sheet:mr-auto">
        {unsaved.keepEditing}
      </Button>
    </QuestionDialog>
  );
}
