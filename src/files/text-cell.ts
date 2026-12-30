import type { Cell } from "@/domain/spreadsheet/sheet";
import { MAX_TEXT_LENGTH } from "./limits";

export function textCell(text: string): Cell | undefined {
  const start = text.slice(0, MAX_TEXT_LENGTH).normalize("NFKC").slice(0, MAX_TEXT_LENGTH);
  return start === "" ? undefined : { kind: "text", text: start };
}
