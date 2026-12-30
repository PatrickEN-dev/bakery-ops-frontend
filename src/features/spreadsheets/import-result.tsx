import type { Ref } from "react";
import { Answer } from "@/components/answer";
import type { Catalog } from "@/domain/catalog";
import { useLocalization } from "@/i18n/localization-provider";
import { describeNotUsed } from "./describe-not-used";
import { describeQuestion } from "./describe-question";
import { fileText } from "./file-text";
import type { LastImport } from "./last-import";
import { LeftOutList } from "./left-out-list";
import { NoteList } from "./note-list";

type ImportSummaryProps = { result: LastImport; titleRef: Ref<HTMLHeadingElement> };

export function ImportSummary({ result, titleRef }: ImportSummaryProps) {
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  const { fileName, changes, plan, unanswered } = result;
  const notes = [
    plan.leftOut.length > 0 && text.valuesLeftOut(plan.leftOut.length),
    unanswered.length > 0 && text.questionsLeftOut(unanswered.length),
    describeNotUsed(localization, plan).length > 0 && text.partsNotUsed,
  ].filter((note) => note !== false);
  return (
    <Answer
      titleRef={titleRef}
      period={fileText(fileName)}
      note={notes.length > 0 ? notes.join(" ") : text.nothingLeftOut}
    >
      {text.applied(changes.length)}
    </Answer>
  );
}

export function NotImported({ result, catalog }: { result: LastImport; catalog: Catalog }) {
  const localization = useLocalization();
  const { productionDate, plan, unanswered } = result;
  return (
    <div className="grid gap-4 empty:hidden">
      <LeftOutList
        leftOut={plan.leftOut}
        unanswered={unanswered.map(
          (question) => describeQuestion(localization, catalog, productionDate, question).legend,
        )}
        catalog={catalog}
      />
      <NoteList notes={describeNotUsed(localization, plan)} />
    </div>
  );
}
