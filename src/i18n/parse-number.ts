import type { Language } from "./languages";

type NumberNotation = { groupSeparator: string; decimalSeparator: string; grouped: RegExp };

const NOTATIONS: Record<Language, NumberNotation> = {
  en: { groupSeparator: ",", decimalSeparator: ".", grouped: /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/ },
  "pt-BR": { groupSeparator: ".", decimalSeparator: ",", grouped: /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/ },
};
const DIGITS = /^\d+$/;
const PLAIN_DECIMAL = /^\d+[.,]\d+$/;

export function parseWholeNumber(text: string, language: Language): number | null {
  const { groupSeparator, decimalSeparator, grouped } = NOTATIONS[language];
  const compact = text.replace(/\s/g, "");
  const isGrouped = grouped.test(compact) && !compact.includes(decimalSeparator);
  const digits = isGrouped ? compact.replaceAll(groupSeparator, "") : compact;
  return DIGITS.test(digits) ? Number(digits) : null;
}

export function parseDecimal(text: string, language: Language): number | null {
  const { groupSeparator, decimalSeparator, grouped } = NOTATIONS[language];
  const compact = text.replace(/\s/g, "");
  if (grouped.test(compact)) {
    return Number(compact.replaceAll(groupSeparator, "").replace(decimalSeparator, "."));
  }
  const isPlain = DIGITS.test(compact) || PLAIN_DECIMAL.test(compact);
  return isPlain ? Number(compact.replace(",", ".")) : null;
}
