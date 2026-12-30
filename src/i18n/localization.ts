import { createFormat, type Format } from "./format";
import { isLanguage, type Language } from "./languages";
import { en, type Messages } from "./messages/en";
import { ptBR } from "./messages/pt-br";

export type Localization = { language: Language; messages: Messages; format: Format };

const localizations: Record<Language, Localization> = {
  en: { language: "en", messages: en, format: createFormat("en") },
  "pt-BR": { language: "pt-BR", messages: ptBR, format: createFormat("pt-BR") },
};

export function localizationFor(language: string): Localization {
  return localizations[isLanguage(language) ? language : "en"];
}
