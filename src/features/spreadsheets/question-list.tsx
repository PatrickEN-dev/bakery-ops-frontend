import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { Answers, Question } from "@/domain/spreadsheet/questions";
import { useLocalization } from "@/i18n/localization-provider";
import { describeQuestion } from "./describe-question";
import { LongList } from "./long-list";
import { QuestionField } from "./question-field";
import { TitledSection } from "./titled-section";

type QuestionListProps = {
  questions: Question[];
  answers: Answers;
  catalog: Catalog;
  productionDate: IsoDate;
  onAnswer: (questionId: string, answer: string) => void;
};

export function QuestionList({ questions, answers, catalog, productionDate, onAnswer }: QuestionListProps) {
  const localization = useLocalization();
  return (
    <TitledSection title={localization.messages.spreadsheets.questions}>
      <LongList items={questions}>
        {(shown) => (
          <div className="divide-y divide-line-soft rounded-panel bg-white px-4 sheet:px-5">
            {shown.map((question) => (
              <QuestionField
                key={question.id}
                question={describeQuestion(localization, catalog, productionDate, question)}
                answer={answers.get(question.id)}
                onAnswer={(answer) => onAnswer(question.id, answer)}
              />
            ))}
          </div>
        )}
      </LongList>
    </TitledSection>
  );
}
