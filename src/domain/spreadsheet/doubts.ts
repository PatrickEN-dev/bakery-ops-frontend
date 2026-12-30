import { isPriceKind, targetKey } from "../data-change";
import { isUnusualChange, timesApart } from "../unusual-change";
import type { ComparedValue, Question } from "./questions";
import type { Comparison } from "./site-comparison";

type Doubt = [targetKey: string, question: Question];

const UNUSUAL_QUANTITY_RATIO = 10;
const LEAST_COMPARED_VALUES = 3;

export function doubtsAbout(compared: readonly Comparison[]): Map<string, Question> {
  const edited = compared.filter(({ isAsExported }) => !isAsExported);
  const older = compared.filter(({ isAsExported, value, shownFrom }) => isAsExported && value !== shownFrom);
  const tables = [...Map.groupBy(edited, ({ tableId }) => tableId).values()];
  return new Map([
    ...tables.flatMap(unusualValues),
    ...askTogether(older, { id: "older-values", type: "older-values", values: older.map(comparedValue) }),
  ]);
}

function unusualValues(table: readonly Comparison[]): Doubt[] {
  const measured = table.filter(({ value, shownFrom }) => value > 0 && shownFrom > 0);
  const unusual = measured
    .filter(({ value, shownFrom }) => isUnusualChange(shownFrom, value))
    .toSorted((a, b) => ratioOf(b) - ratioOf(a));
  const isMostlyUnusual = measured.length >= LEAST_COMPARED_VALUES && unusual.length * 2 > measured.length;
  const [worst] = unusual;
  if (worst && (isMostlyUnusual || worst.tableHasFractions)) {
    const { tableId, sheetName } = worst;
    const values = unusual.map(comparedValue);
    return askTogether(unusual, { id: `values/${tableId}`, type: "unusual-values", sheetName, values });
  }
  return unusual
    .filter((comparison) => isPriceKind(comparison.target.kind) || ratioOf(comparison) >= UNUSUAL_QUANTITY_RATIO)
    .map((comparison) => {
      const key = targetKey(comparison.target);
      return [key, { id: `value/${key}`, type: "unusual-value", value: comparedValue(comparison) }];
    });
}

function askTogether(comparisons: readonly Comparison[], question: Question): Doubt[] {
  return comparisons.map(({ target }) => [targetKey(target), question]);
}

function comparedValue({ target, shownFrom, value }: Comparison): ComparedValue {
  return { target, before: shownFrom, after: value };
}

function ratioOf({ value, shownFrom }: Comparison): number {
  return timesApart(shownFrom, value);
}
