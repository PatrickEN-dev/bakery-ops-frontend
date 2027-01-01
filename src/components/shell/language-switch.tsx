import { rememberLanguage } from "@/i18n/chosen-language";
import { LANGUAGE_NAMES, LANGUAGES } from "@/i18n/languages";
import { useLocalization } from "@/i18n/localization-provider";
import { cn } from "../cn";
import { GuardedLink } from "../side-panel/guarded-link";
import { useAddressParameters } from "../use-address-parameters";
import { useKnownPath } from "./screens";

type LanguageSwitchProps = { className?: string; onClick?: () => void };

export function LanguageSwitch({ className, onClick }: LanguageSwitchProps) {
  const { language: currentLanguage } = useLocalization();
  const path = useKnownPath();
  const parameters = new URLSearchParams(useAddressParameters());
  parameters.delete("item");
  const query = parameters.toString();
  return LANGUAGES.filter((language) => language !== currentLanguage).map((language) => (
    <GuardedLink
      key={language}
      href={query ? `/${language}${path}?${query}` : `/${language}${path}`}
      hrefLang={language}
      referrerPolicy="same-origin"
      lang={language}
      onClick={onClick}
      onLeave={() => rememberLanguage(language)}
      className={cn("inline-flex items-center rounded-control font-medium", className)}
    >
      {LANGUAGE_NAMES[language]}
    </GuardedLink>
  ));
}
