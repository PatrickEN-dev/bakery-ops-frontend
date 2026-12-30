import { useId } from "react";
import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { ImportPlan } from "@/domain/spreadsheet/import-plan";
import type { Answers } from "@/domain/spreadsheet/reading";
import { useLocalization } from "@/i18n/localization-provider";
import { describeQuestion } from "./describe-question";
import { useFirstItems } from "./use-first-items";

type QuestionListProps = {
  questions: ImportPlan["questions"];
  answers: Answers;
  catalog: Catalog;
  productionDate: IsoDate;
  onAnswer: (questionId: string, answer: string) => void;
};

export function QuestionList({ questions, answers, catalog, productionDate, onAnswer }: QuestionListProps) {
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  const titleId = useId();
  const { shown, showAll } = useFirstItems(questions);
  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {text.questions}
      </h3>
      <div className="divide-y divide-line-soft rounded-panel bg-white px-4 sheet:px-5">
        {shown.map((question) => {
          const { legend, options } = describeQuestion(localization, catalog, productionDate, question);
          return (
            <fieldset key={question.id} className="py-4">
              <legend className="float-left mb-3 w-full font-medium">{legend}</legend>
              <div className="clear-both flex flex-wrap gap-2">
                {options.map(({ answer, label }) => (
                  <label
                    key={answer}
                    className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border border-field px-4 font-medium outline-accent hover:border-ink hover:bg-tint has-checked:border-accent has-checked:bg-band has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                  >
                    <input
                      type="radio"
                      name={question.id}
                      checked={answers.get(question.id) === answer}
                      onChange={() => onAnswer(question.id, answer)}
                      className="size-4 accent-accent outline-none"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      {showAll}
    </section>
  );
}
