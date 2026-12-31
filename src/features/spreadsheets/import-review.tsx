import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode, type Ref } from "react";
import { bakeryApi } from "@/api/client";
import { ActionCard } from "@/components/action-card";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { LateOrdersQuestion } from "@/components/late-orders";
import { WorkArea } from "@/components/work-area";
import type { Catalog } from "@/domain/catalog";
import type { ImportSource } from "@/domain/spreadsheet/import-context";
import { planImport, type ImportPlan } from "@/domain/spreadsheet/import-plan";
import type { Answers } from "@/domain/spreadsheet/questions";
import type { Sheet } from "@/domain/spreadsheet/sheet";
import type { LeftOutReason } from "@/domain/spreadsheet/stored-value";
import { useLocalization } from "@/i18n/localization-provider";
import type { Messages } from "@/i18n/messages/en";
import { ChangeList } from "./change-list";
import { describeNotUsed } from "./describe-not-used";
import { fileText } from "./file-text";
import { rememberImport } from "./last-import";
import { LeftOutList } from "./left-out-list";
import { NoteList } from "./note-list";
import { QuestionList } from "./question-list";

const REASONS_CHOSEN_BY_THE_PERSON: readonly LeftOutReason[] = ["kept-value", "refused-value"];

type ImportReviewProps = {
  fileName: string;
  sheets: Sheet[];
  source: ImportSource;
  catalog: Catalog;
  asksAboutLateOrders: boolean;
  titleRef: Ref<HTMLHeadingElement>;
  exportCard: ReactNode;
  onOpenDialog: () => void;
  onDone: () => void;
};

export function ImportReview(props: ImportReviewProps) {
  const { fileName, sheets, source, catalog, asksAboutLateOrders, titleRef, exportCard, onOpenDialog, onDone } = props;
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  const { run } = source.current;
  const { productionDate } = run;
  const [answers, setAnswers] = useState<Answers>(new Map());
  const plan = planImport(sheets, source, answers);
  const { questions, changes, leftOut, unchangedCount } = plan;
  const unanswered = questions.filter(({ id }) => !answers.has(id));
  const unansweredNote = unanswered.length > 0 ? text.unanswered(unanswered.length) : null;
  const { title, note } = summarize(text, plan, unanswered.length);
  const isUnrelated = plan.tables.every(({ status }) => status === "unrelated");
  const notes = [
    ...(unchangedCount > 0 && changes.length > 0 ? [text.unchanged(unchangedCount)] : []),
    ...(isUnrelated ? [] : describeNotUsed(localization, plan)),
  ];

  const [asksAboutOrders, setAsksAboutOrders] = useState(false);
  const isLate = asksAboutLateOrders && changes.some(({ target }) => target.kind === "orders");

  async function applyAll() {
    const applied = changes.map(({ target, from, to }) => ({ target, from, to }));
    await bakeryApi.applyChanges({ productionDate, changes: applied });
    rememberImport({ fileName, productionDate, changes: applied, plan, unanswered });
  }

  const apply = useMutation({ mutationFn: (save: () => Promise<void>) => save(), onSuccess: onDone });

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
            <ActionCard title={text.allGood} description={unansweredNote ?? text.canBeUndone}>
              <Button
                variant="onAction"
                focusableWhenDisabled
                disabled={apply.isPending}
                onClick={() => (isLate ? setAsksAboutOrders(true) : apply.mutate(applyAll))}
              >
                {text.apply(changes.length)}
              </Button>
            </ActionCard>
          )}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              focusableWhenDisabled
              disabled={apply.isPending}
              onClick={onOpenDialog}
              className="flex-1"
            >
              {text.chooseAnother}
            </Button>
            <Button variant="quiet" onClick={onDone} className="px-3">
              {text.back}
            </Button>
          </div>
          {questions.length === 0 && changes.length === 0 && exportCard}
        </>
      }
    >
      <p role="status" className="sr-only">
        {answers.size > 0 && [text.changesFound(changes.length), unansweredNote].filter(Boolean).join(". ")}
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
        {[...Map.groupBy(changes, ({ target }) => target.kind)].map(([kind, group]) => (
          <ChangeList key={kind} kind={kind} changes={group} catalog={catalog} />
        ))}
        <LeftOutList leftOut={leftOut} catalog={catalog} startsOpen={changes.length === 0 && unanswered.length === 0} />
        <NoteList notes={notes} />
      </div>
      {asksAboutOrders && (
        <LateOrdersQuestion
          run={run}
          save={applyAll}
          onConfirm={(save) => {
            setAsksAboutOrders(false);
            apply.mutate(save);
          }}
          onGoBack={() => setAsksAboutOrders(false)}
        />
      )}
    </WorkArea>
  );
}

function summarize(
  text: Messages["spreadsheets"],
  { tables, changes, leftOut, unchangedCount }: ImportPlan,
  unansweredCount: number,
): { title: string; note?: string } {
  const recognized = tables.filter((table) => table.status === "recognized");
  const knownNames = recognized.reduce((total, { score }) => total + score.knownNames, 0);
  const names = recognized.reduce((total, { score }) => total + score.names, 0);
  const found = recognized.length > 0 ? text.recognized(knownNames, names) : undefined;
  if (changes.length > 0) return { title: text.changesFound(changes.length), note: found };
  if (unansweredCount > 0) return { title: text.questionsFirst(unansweredCount), note: found };
  if (tables.every(({ status }) => status === "unrelated" || status === "hidden"))
    return { title: text.unrelated, note: text.unrelatedNote };
  const notUsable = leftOut.filter(({ reason }) => !REASONS_CHOSEN_BY_THE_PERSON.includes(reason));
  if (notUsable.length > 0 && unchangedCount > 0)
    return { title: text.valuesNotUsable(notUsable.length), note: text.unchanged(unchangedCount) };
  if (unchangedCount > 0) return { title: text.nothingNew, note: text.unchanged(unchangedCount) };
  return { title: text.nothingUsable, note: text.nothingUsableNote };
}
