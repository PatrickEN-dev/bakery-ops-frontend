"use client";

import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { bakeryApi } from "@/api/client";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { useAsksAboutLateOrders } from "@/components/late-orders";
import { WorkArea } from "@/components/work-area";
import { undoOf } from "@/domain/data-change";
import type { Sheet } from "@/domain/spreadsheet/sheet";
import type { FileProblem } from "@/files/file-error";
import { readSpreadsheet } from "@/files/read-spreadsheet";
import { useLocalization } from "@/i18n/localization-provider";
import { ExportCard } from "./export-card";
import { FileInput } from "./file-input";
import { FilePicker } from "./file-picker";
import { fileText } from "./file-text";
import { ImportSummary, NotImported } from "./import-result";
import { ImportReview } from "./import-review";
import { rememberImport, useLastImport } from "./last-import";
import { useDropGuard } from "./use-drop-guard";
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
  const asksAboutLateOrders = useAsksAboutLateOrders(current.run);
  const title = useRef<HTMLHeadingElement>(null);
  const exportTitle = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const latestChoice = useRef<AbortController>(null);
  const [state, setState] = useState<ImportState>({ step: "start" });
  const lastImport = useLastImport();
  const applied = lastImport?.productionDate === productionDate ? lastImport : null;
  const undoPlan = undoOf(applied?.changes ?? [], current);
  useDropGuard();

  useEffect(() => {
    if (location.hash !== "#download") return;
    queueMicrotask(() => {
      flushSync(() => setState({ step: "start" }));
      exportTitle.current?.focus();
    });
  }, []);

  function show(next: ImportState) {
    flushSync(() => setState(next));
    title.current?.focus();
  }

  async function read([file, ...others]: File[]) {
    if (!file) return;
    latestChoice.current?.abort();
    const choice = new AbortController();
    latestChoice.current = choice;
    if (others.length > 0) {
      setState({ step: "too-many-files" });
      return;
    }
    const fileName = file.name;
    const reading: ImportState = { step: "reading", fileName };
    if (state.step === "review") show(reading);
    else setState(reading);
    const result = await readSpreadsheet(file, choice.signal);
    if (result === null) return;
    if ("problem" in result) setState({ step: "refused", fileName, problem: result.problem });
    else show({ step: "review", fileName, sheets: result.sheets });
  }

  const undo = useMutation({
    mutationFn: async () => {
      const { changes, keptCount } = undoPlan;
      await bakeryApi.applyChanges({ productionDate, changes });
      return { count: changes.length, keptCount };
    },
    onSuccess: (undone) => {
      rememberImport(null);
      show({ step: "undone", ...undone });
    },
  });

  const exportCard = <ExportCard data={exportData} titleRef={exportTitle} />;
  const undone = state.step === "undone" ? state : null;
  const openDialog = () => input.current?.click();
  return (
    <div className="wrap-anywhere">
      <FileInput ref={input} onChoose={(files) => void read(files)} />
      {state.step === "review" ? (
        <ImportReview
          fileName={state.fileName}
          sheets={state.sheets}
          source={importSource}
          catalog={catalog}
          asksAboutLateOrders={asksAboutLateOrders}
          titleRef={title}
          exportCard={exportCard}
          onOpenDialog={openDialog}
          onDone={() => show({ step: "start" })}
        />
      ) : (
        <WorkArea
          answer={
            <div className="grid gap-4 sheet:gap-5">
              {applied ? (
                <>
                  <ImportSummary result={applied} titleRef={title} />
                  {undoPlan.lockedCount > 0 ? (
                    <p className="max-w-160 px-1 text-soft sheet:px-0">{text.undoIsLocked}</p>
                  ) : (
                    <Button
                      variant="secondary"
                      focusableWhenDisabled
                      disabled={undo.isPending}
                      onClick={() => undo.mutate()}
                      className="justify-self-start gap-2"
                    >
                      <Undo2 aria-hidden="true" className="size-4" />
                      {text.undoImport}
                    </Button>
                  )}
                  <NotImported result={applied} catalog={catalog} />
                </>
              ) : (
                <Answer
                  titleRef={title}
                  period={text.formats}
                  note={undone && undone.keptCount > 0 ? text.kept(undone.keptCount) : text.understands}
                >
                  {undone ? text.wentBack(undone.count) : text.start}
                </Answer>
              )}
              <FilePicker
                isReading={state.step === "reading"}
                onOpenDialog={openDialog}
                onDropFiles={(files) => void read(files)}
              >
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
          cards={exportCard}
        />
      )}
    </div>
  );
}
