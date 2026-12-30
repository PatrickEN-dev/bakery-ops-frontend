import type { Language } from "./languages";

const GROUPED_NUMBER: Record<Language, RegExp> = {
  en: /^\d{1,3}(,\d{3})+(\.\d+)?$/,
  "pt-BR": /^\d{1,3}(\.\d{3})+(,\d+)?$/,
};
const PLAIN_NUMBER = /^\d+([.,]\d+)?$/;

export function parseNumber(text: string, language: Language): number | null {
  const compact = text.replace(/\s/g, "");
  if (GROUPED_NUMBER[language].test(compact)) {
    const [groupSeparator, decimalSeparator] = language === "en" ? [",", "."] : [".", ","];
    return Number(compact.replaceAll(groupSeparator, "").replace(decimalSeparator, "."));
  }
  return PLAIN_NUMBER.test(compact) ? Number(compact.replace(",", ".")) : null;
}
