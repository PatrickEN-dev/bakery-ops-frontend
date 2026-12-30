import { useMutation } from "@tanstack/react-query";
import { useState, type Ref } from "react";
import { bakeryApi } from "@/api/client";
import { ActionCard } from "@/components/action-card";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { WorkArea } from "@/components/work-area";
import type { Catalog } from "@/domain/catalog";
import { planImport, type ImportPlan, type ImportSource } from "@/domain/spreadsheet/import-plan";
import type { Answers } from "@/domain/spreadsheet/reading";
import type { Sheet } from "@/domain/spreadsheet/sheet";
import { useLocalization } from "@/i18n/localization-provider";
import type { Messages } from "@/i18n/messages/en";
import { ChangeList } from "./change-list";
import { fileText } from "./file-text";
import { rememberImport } from "./last-import";
import { LeftOutList } from "./left-out-list";
import { NotReadList } from "./not-read-list";
import { QuestionList } from "./question-list";

type ImportReviewProps = {
  fileName: string;
  sheets: Sheet[];
  source: ImportSource;
  catalog: Catalog;
  titleRef: Ref<HTMLHeadingElement>;
  onDone: () => void;
};

export function ImportReview({ fileName, sheets, source, catalog, titleRef, onDone }: ImportReviewProps) {
  const { messages, format } = useLocalization();
  const text = messages.spreadsheets;
  const { productionDate } = source.current.run;
  const [answers, setAnswers] = useState<Answers>(new Map());
  const plan = planImport(sheets, source, answers);
  const { questions, changes, leftOut } = plan;
  const unansweredCount = questions.filter(({ id }) => !answers.has(id)).length;
  const unanswered = unansweredCount > 0 ? text.unanswered(unansweredCount) : null;
  const changesByKind = [...Map.groupBy(changes, ({ target }) => target.kind)];
  const { title, note } = summarize(text, plan, unansweredCount);

  const apply = useMutation({
    mutationFn: async () => {
      const applied = changes.map(({ target, from, to }) => ({ target, from, to }));
      await bakeryApi.applyChanges({ productionDate, changes: applied });
      rememberImport({ fileName, productionDate, changes: applied, leftOut, unansweredCount });
    },
    onSuccess: onDone,
  });

  return (
    <WorkArea
      answer={
        <Answer titleRef={titleRef} period={fileText(fileName)} note={note}>
          {title}
        </Answer>
      }
      cards={
        <>
          {changes.length > 0 && (
            <ActionCard
              title={format.list(changesByKind.map(([kind]) => text.kinds[kind]))}
              description={unanswered ?? text.canBeUndone}
            >
              <Button
                variant="onAction"
                focusableWhenDisabled
                disabled={apply.isPending}
                onClick={() => apply.mutate()}
              >
                {text.apply(changes.length)}
              </Button>
            </ActionCard>
          )}
          <Button variant="secondary" onClick={onDone}>
            {text.chooseAnother}
          </Button>
        </>
      }
      panel={null}
    >
      <p role="status" className="sr-only">
        {answers.size > 0 && [text.changesFound(changes.length), unanswered].filter(Boolean).join(". ")}
      </p>
      <div className="grid gap-6">
        {questions.length > 0 && (
          <QuestionList
            questions={questions}
            answers={answers}
            catalog={catalog}
            productionDate={productionDate}
            onAnswer={(questionId, answer) => setAnswers(new Map(answers).set(questionId, answer))}
          />
        )}
        {changesByKind.map(([kind, group]) => (
          <ChangeList key={kind} kind={kind} changes={group} catalog={catalog} />
        ))}
        {leftOut.length > 0 && <LeftOutList leftOut={leftOut} />}
        <NotReadList plan={plan} />
      </div>
    </WorkArea>
  );
}

function summarize(
  text: Messages["spreadsheets"],
  { tables, changes, unchangedCount }: ImportPlan,
  unansweredCount: number,
): { title: string; note?: string } {
  const recognised = tables.filter((table) => table.status === "recognised");
  const knownNames = recognised.reduce((total, { score }) => total + score.knownNames, 0);
  const names = recognised.reduce((total, { score }) => total + score.names, 0);
  const found = recognised.length > 0 ? text.recognised(knownNames, names) : undefined;
  if (changes.length > 0) return { title: text.changesFound(changes.length), note: found };
  if (unansweredCount > 0) return { title: text.questionsFirst(unansweredCount), note: found };
  if (tables.every(({ status }) => status === "unrelated" || status === "hidden"))
    return { title: text.unrelated, note: text.unrelatedNote };
  if (unchangedCount > 0) return { title: text.nothingNew, note: text.unchanged(unchangedCount) };
  return { title: text.nothingUsable, note: text.nothingUsableNote };
}
