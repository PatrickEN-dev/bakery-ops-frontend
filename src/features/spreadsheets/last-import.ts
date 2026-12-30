import { keptValue, useKeptValue } from "@/components/kept-value";
import type { IsoDate } from "@/domain/calendar";
import type { DataChange } from "@/domain/data-change";
import type { ImportPlan } from "@/domain/spreadsheet/import-plan";
import type { Question } from "@/domain/spreadsheet/questions";

export type LastImport = {
  fileName: string;
  productionDate: IsoDate;
  changes: DataChange[];
  plan: ImportPlan;
  unanswered: Question[];
};

const keptImport = keptValue<LastImport | null>(null);

export const rememberImport = keptImport.write;

export function useLastImport(): LastImport | null {
  return useKeptValue(keptImport);
}
