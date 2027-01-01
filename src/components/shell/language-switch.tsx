import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { rememberLanguage } from "@/i18n/chosen-language";
import { LANGUAGE_NAMES, LANGUAGES } from "@/i18n/languages";
import { useLocalization } from "@/i18n/localization-provider";
import { cn } from "../cn";
import { GuardedLink } from "../side-panel/guarded-link";
import { useKnownPath } from "./screens";

type LanguageSwitchProps = { className?: string; onClick?: () => void };

export function LanguageSwitch(props: LanguageSwitchProps) {
  return (
    <Suspense fallback={<LanguageLinks {...props} query="" />}>
      <LanguageLinksWithQuery {...props} />
    </Suspense>
  );
}

function LanguageLinksWithQuery(props: LanguageSwitchProps) {
  const parameters = new URLSearchParams(useSearchParams());
  parameters.delete("item");
  return <LanguageLinks {...props} query={parameters.toString()} />;
}

function LanguageLinks({ className, onClick, query }: LanguageSwitchProps & { query: string }) {
  const { language: currentLanguage } = useLocalization();
  const path = useKnownPath();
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
