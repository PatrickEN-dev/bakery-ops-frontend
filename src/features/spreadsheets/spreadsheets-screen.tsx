"use client";

import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { bakeryApi } from "@/api/client";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { WorkArea } from "@/components/work-area";
import { undoOf } from "@/domain/data-change";
import type { Sheet } from "@/domain/spreadsheet/sheet";
import type { FileProblem } from "@/files/file-error";
import { readSpreadsheet } from "@/files/read-spreadsheet";
import { useLocalization } from "@/i18n/localization-provider";
import { ExportCard } from "./export-card";
import { FilePicker } from "./file-picker";
import { fileText } from "./file-text";
import { ImportReview } from "./import-review";
import { rememberImport, useLastImport } from "./last-import";
import { LeftOutList } from "./left-out-list";
import { useSpreadsheetData } from "./use-spreadsheet-data";

type ImportState =
  | { step: "start" }
  | { step: "reading"; fileName: string }
  | { step: "too-many-files" }
  | { step: "refused"; fileName: string; problem: FileProblem }
  | { step: "review"; fileName: string; sheets: Sheet[] }
  | { step: "undone"; count: number; keptCount: number };

export function SpreadsheetsScreen() {
  const { messages } = useLocalization();
  const text = messages.spreadsheets;
  const { catalog, current, exportData, importSource } = useSpreadsheetData();
  const { productionDate } = current.run;
  const title = useRef<HTMLHeadingElement>(null);
  const latestFile = useRef<File>(null);
  const [state, setState] = useState<ImportState>({ step: "start" });
  const lastImport = useLastImport();
  const applied = lastImport?.productionDate === productionDate ? lastImport : null;

  function show(next: ImportState) {
    flushSync(() => setState(next));
    title.current?.focus();
  }

  async function read(files: File[]) {
    const [file] = files;
    if (!file) return;
    latestFile.current = file;
    if (files.length > 1) {
      setState({ step: "too-many-files" });
      return;
    }
    const fileName = file.name;
    setState({ step: "reading", fileName });
    const result = await readSpreadsheet(file);
    if (latestFile.current !== file) return;
    if ("problem" in result) setState({ step: "refused", fileName, problem: result.problem });
    else show({ step: "review", fileName, sheets: result.sheets });
  }

  const undo = useMutation({
    mutationFn: async () => {
      const { changes, keptCount } = undoOf(applied?.changes ?? [], current);
      await bakeryApi.applyChanges({ productionDate, changes });
      return { count: changes.length, keptCount };
    },
    onSuccess: (undone) => {
      rememberImport(null);
      show({ step: "undone", ...undone });
    },
  });

  if (state.step === "review") {
    return (
      <ImportReview
        fileName={state.fileName}
        sheets={state.sheets}
        source={importSource}
        catalog={catalog}
        titleRef={title}
        onDone={() => show({ step: "start" })}
      />
    );
  }

  function headline() {
    if (applied) {
      return (
        <Answer titleRef={title} period={fileText(applied.fileName)} note={leftOutNote(applied)}>
          {text.applied(applied.changes.length)}
        </Answer>
      );
    }
    const undone = state.step === "undone" ? state : null;
    return (
      <Answer
        titleRef={title}
        period={text.privacy}
        note={undone && undone.keptCount > 0 ? text.kept(undone.keptCount) : text.understands}
      >
        {undone ? text.wentBack(undone.count) : text.start}
      </Answer>
    );
  }

  function leftOutNote({ leftOut, unansweredCount }: NonNullable<typeof applied>): string {
    if (unansweredCount > 0) return text.unanswered(unansweredCount);
    return leftOut.length > 0 ? text.rowsLeftOut(leftOut.length) : text.nothingLeftOut;
  }

  return (
    <WorkArea
      answer={
        <div className="grid gap-4 sheet:gap-5">
          {headline()}
          {applied && (
            <Button variant="secondary" onClick={() => undo.mutate()} className="justify-self-start gap-2">
              <Undo2 aria-hidden="true" className="size-4" />
              {text.undoImport}
            </Button>
          )}
          <FilePicker isReading={state.step === "reading"} onChoose={(files) => void read(files)}>
            <p role="status" className="font-medium empty:hidden">
              {state.step === "reading" && text.reading(fileText(state.fileName))}
            </p>
            <p role="alert" className="max-w-120 font-medium text-alert empty:hidden">
              {state.step === "too-many-files" && text.oneFile}
              {state.step === "refused" && `${fileText(state.fileName)}: ${text.problems[state.problem]}`}
            </p>
          </FilePicker>
        </div>
      }
      cards={<ExportCard data={exportData} />}
      panel={null}
    >
      {applied && applied.leftOut.length > 0 && <LeftOutList leftOut={applied.leftOut} />}
    </WorkArea>
  );
}
