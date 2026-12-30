import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "../button";
import { QuestionDialog } from "../question-dialog";

type UnsavedQuestionProps = {
  title: string;
  onSave: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
};

export function UnsavedQuestion({ title, onSave, onDiscard, onKeepEditing }: UnsavedQuestionProps) {
  const { unsaved } = useLocalization().messages;
  return (
    <QuestionDialog title={unsaved.title} description={unsaved.description(title)} onCancel={onKeepEditing}>
      <Button
        onClick={({ currentTarget }) => {
          currentTarget.closest("dialog")?.close();
          onSave();
        }}
      >
        {unsaved.save}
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
