import { Button } from "@/components/button";
import { QuestionDialog } from "@/components/question-dialog";
import { useLocalization } from "@/i18n/localization-provider";

type LeftoversQuestionProps = { left: string; usualUnits: number; onConfirm: () => void; onGoBack: () => void };

export function LeftoversQuestion({ left, usualUnits, onConfirm, onGoBack }: LeftoversQuestionProps) {
  const { messages, format } = useLocalization();
  const { farFromUsual, itIsRight } = messages.returns;
  return (
    <QuestionDialog
      title={farFromUsual.title}
      description={farFromUsual.description(left, format.units(usualUnits))}
      onCancel={onGoBack}
    >
      <Button onClick={onConfirm}>{itIsRight}</Button>
      <Button variant="secondary" onClick={onGoBack}>
        {messages.goBack}
      </Button>
    </QuestionDialog>
  );
}
