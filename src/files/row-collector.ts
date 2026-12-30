import type { Cell, SheetRow } from "@/domain/spreadsheet/sheet";
import { FileError } from "./file-error";
import { MAX_CELLS, MAX_ROWS } from "./limits";

export type RowCollector = { add(rows: SheetRow[], number: number, cells: (Cell | undefined)[]): void };

export function createRowCollector(): RowCollector {
  let rowCount = 0;
  let cellCount = 0;
  return {
    add(rows, number, cells) {
      const filled = cells.filter((cell) => cell !== undefined).length;
      if (filled === 0) return;
      rowCount += 1;
      cellCount += filled;
      if (rowCount > MAX_ROWS || cellCount > MAX_CELLS) throw new FileError("too-long");
      rows.push({ number, cells });
    },
  };
}
