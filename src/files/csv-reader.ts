import type { Cell, Sheet, SheetRow } from "@/domain/spreadsheet/sheet";
import { FileError } from "./file-error";
import { MAX_COLUMNS } from "./limits";
import { createRowCollector } from "./row-collector";
import { textCell } from "./text-cell";

const DELIMITERS = [";", "\t", ","] as const;
const LINES_TO_JUDGE = 20;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000e-\u001f]/;

export function readCsv(bytes: Uint8Array, name: string): Sheet[] {
  const text = decodeText(bytes);
  if (CONTROL_CHARACTERS.test(text) || text.trimStart().startsWith("<")) throw new FileError("not-a-spreadsheet");
  const delimiter = likelyDelimiter(text);
  const collector = createRowCollector();
  const rows: SheetRow[] = [];
  let cells: (Cell | undefined)[] = [];
  let line = 1;
  let firstLine = 1;
  let at = 0;
  while (at < text.length) {
    const { value, next } = readField(text, at, delimiter);
    const cell = value.trim() === "" ? undefined : textCell(value);
    if (cells.length < MAX_COLUMNS) cells.push(cell);
    else if (cell) throw new FileError("too-long");
    const ending = text[next];
    at = next + 1;
    if (ending === delimiter && at < text.length) continue;
    if (ending === "\r" && text[at] === "\n") at += 1;
    collector.add(rows, firstLine, cells);
    line += 1;
    firstLine = line;
    cells = [];
  }
  return [{ name, isHidden: false, hiddenCount: 0, rows }];
}

function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function readField(text: string, start: number, delimiter: string): { value: string; next: number } {
  if (text[start] !== '"') return plainField(text, start, delimiter);
  const parts: string[] = [];
  let at = start + 1;
  for (;;) {
    const quote = text.indexOf('"', at);
    if (quote === -1) throw new FileError("damaged");
    parts.push(text.slice(at, quote));
    if (text[quote + 1] !== '"') {
      const rest = plainField(text, quote + 1, delimiter);
      return { value: parts.join('"') + rest.value, next: rest.next };
    }
    at = quote + 2;
  }
}

function plainField(text: string, start: number, delimiter: string): { value: string; next: number } {
  let next = start;
  while (next < text.length && text[next] !== delimiter && text[next] !== "\n" && text[next] !== "\r") next += 1;
  return { value: text.slice(start, next), next };
}

function likelyDelimiter(text: string): string {
  const lines = text
    .slice(0, 20_000)
    .split(/\r?\n|\r/)
    .filter((line) => line.trim() !== "")
    .slice(0, LINES_TO_JUDGE);
  const linesWith = (delimiter: string) => lines.filter((line) => line.includes(delimiter)).length;
  return DELIMITERS.reduce<string>((best, next) => (linesWith(next) > linesWith(best) ? next : best), DELIMITERS[0]);
}
