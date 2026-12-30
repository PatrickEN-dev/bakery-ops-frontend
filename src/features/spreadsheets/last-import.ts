import { useSyncExternalStore } from "react";
import type { IsoDate } from "@/domain/calendar";
import type { DataChange } from "@/domain/data-change";
import type { LeftOut } from "@/domain/spreadsheet/reading";

type LastImport = {
  fileName: string;
  productionDate: IsoDate;
  changes: DataChange[];
  leftOut: LeftOut[];
  unansweredCount: number;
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
