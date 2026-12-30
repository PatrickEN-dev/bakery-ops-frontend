import { cn } from "cn";
import { LANGUAGE_NAMES, LANGUAGES } from "@/i18n/languages";
import { useLocalization } from "@/i18n/localization-provider";
import { GuardedLink } from "../side-panel/guarded-link";
import { useScreens } from "./screens";

export function LanguageSwitch({ className }: { className?: string }) {
  const { language: currentLanguage, messages } = useLocalization();
  const path = useScreens().find(({ isCurrent }) => isCurrent)?.path ?? "";
  return (
    <nav aria-label={messages.shell.language} className={cn("flex gap-x-4", className)}>
      {LANGUAGES.map((language) => (
        <GuardedLink
          key={language}
          href={`/${language}${path}`}
          lang={language}
          aria-current={language === currentLanguage ? "true" : undefined}
          className="inline-flex min-h-8 items-center rounded-control font-medium text-nav hover:text-ink hover:underline hover:underline-offset-3 aria-[current]:font-semibold aria-[current]:text-ink max-sheet:min-h-11 forced-colors:aria-[current]:text-[Highlight]"
        >
          {LANGUAGE_NAMES[language]}
        </GuardedLink>
      ))}
    </nav>
  );
}
