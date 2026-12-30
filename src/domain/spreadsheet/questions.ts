import type { DataKind, DataTarget } from "../data-change";
import type { NameKind } from "./names";
import type { DatedKind } from "./objections";
import type { Meaning } from "./recognition";
import type { DecimalMark, MonthAndDay } from "./values";

export type Answers = ReadonlyMap<string, string>;

export type DoubtReason = "unclear-columns" | "few-matches" | "other-subject";

export type ComparedValue = { target: DataTarget; before: number; after: number };

export type Question = { id: string } & (
  | { type: "same-name"; kind: NameKind; text: string; itemId: string }
  | {
      type: "decimal-mark";
      title: string;
      example: string;
      target: DataTarget;
      options: { mark: DecimalMark; value: number | null }[];
    }
  | { type: "date-order"; sheetName: string; dayFirst: MonthAndDay; monthFirst: MonthAndDay }
  | {
      type: "meaning";
      sheetName: string;
      reason: DoubtReason;
      quoted: string[];
      options: { id: string; kind: DataKind; unit: Meaning["unit"]; title: string; letters: string }[];
    }
  | { type: "one-customer"; customerId: string; names: string[] }
  | { type: "untitled-columns"; sheetName: string; letters: string[] }
  | { type: "which-bake" }
  | { type: "stated-day"; kind: DatedKind; sheetName: string; stated: string[] }
  | { type: "unusual-value"; value: ComparedValue }
  | { type: "unusual-values"; sheetName: string; values: ComparedValue[] }
  | { type: "older-values"; values: ComparedValue[] }
);

export type Ask = (question: Question) => string | undefined;
