import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "./button";
import { QuestionDialog } from "./question-dialog";

export type Difference = { name: string; now: string; expected: string };

type DifferenceQuestionProps = {
  description: string;
  differences: Difference[];
  confirmLabel: string;
  onConfirm: () => void;
  onGoBack: () => void;
};

export function DifferenceQuestion({
  description,
  differences,
  confirmLabel,
  onConfirm,
  onGoBack,
}: DifferenceQuestionProps) {
  const { messages } = useLocalization();
  return (
    <QuestionDialog
      title={messages.reviewTitle(differences.length)}
      description={description}
      details={
        <ul className="mt-3 divide-y divide-line-soft border-y border-line-soft">
          {differences.map(({ name, now, expected }) => (
            <li key={name} className="flex min-h-12 items-center justify-between gap-4">
              {name}
              <span className="text-right whitespace-nowrap">
                <b>{now}</b>
                <span className="block text-note text-soft">{messages.previously(expected)}</span>
              </span>
            </li>
          ))}
        </ul>
      }
      onCancel={onGoBack}
    >
      <Button onClick={onConfirm}>{confirmLabel}</Button>
      <Button variant="secondary" onClick={onGoBack}>
        {messages.goBack}
      </Button>
    </QuestionDialog>
  );
}
