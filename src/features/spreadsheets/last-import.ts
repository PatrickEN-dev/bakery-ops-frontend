import { useSyncExternalStore } from "react";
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

let lastImport: LastImport | null = null;
const listeners = new Set<() => void>();

export function rememberImport(next: LastImport | null): void {
  lastImport = next;
  for (const notify of listeners) notify();
}

export function useLastImport(): LastImport | null {
  return useSyncExternalStore(
    subscribe,
    () => lastImport,
    () => null,
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
