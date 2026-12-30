"use client";

import { createContext, use, type ReactNode } from "react";
import type { Language } from "./languages";
import { localizationFor } from "./localization";

const LanguageContext = createContext<Language>("en");

export function LocalizationProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export function useLocalization() {
  return localizationFor(use(LanguageContext));
}
