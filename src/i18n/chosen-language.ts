import type { Language } from "./languages";

export const CHOSEN_LANGUAGE_COOKIE = "chosen-language";

export const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export function rememberLanguage(language: Language) {
  document.cookie = `${CHOSEN_LANGUAGE_COOKIE}=${language}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax`;
}
