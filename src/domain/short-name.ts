import { normalizeText } from "./spreadsheet/words";

const SHORTEST_SHORT_NAME = 3;

export function shortNameOf(name: string, wordsLeftOut: readonly string[], takenNames: readonly string[]): string {
  const words = name.split(/\s+/);
  const isKept = (word: string) => !wordsLeftOut.includes(normalizeText(word));
  const first = words.findIndex(isKept);
  const last = first > 0 ? words.length - 1 : words.findLastIndex(isKept);
  const shortName = first === -1 ? "" : words.slice(first, last + 1).join(" ");
  const isTaken = takenNames.some((taken) => normalizeText(taken) === normalizeText(shortName));
  return shortName.length < SHORTEST_SHORT_NAME || isTaken ? name : shortName;
}
