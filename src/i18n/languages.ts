export const LANGUAGES = ["en", "pt-BR"] as const;

export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", "pt-BR": "Português" };

export function isLanguage(value: string): value is Language {
  return LANGUAGES.some((language) => language === value);
}
