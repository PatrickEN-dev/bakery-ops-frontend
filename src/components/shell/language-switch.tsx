import { cn } from "cn";
import Link from "next/link";
import { LANGUAGE_NAMES, LANGUAGES } from "@/i18n/languages";
import { useLocalization } from "@/i18n/localization-provider";
import { useScreens } from "./screens";

export function LanguageSwitch({ className }: { className?: string }) {
  const { language: currentLanguage, messages } = useLocalization();
  const path = useScreens().find(({ isCurrent }) => isCurrent)?.path ?? "";
  return (
    <nav
      aria-label={messages.shell.language}
      className={cn("grid gap-0.5 rounded-control bg-side-well p-0.5 text-note wide:grid-cols-2", className)}
    >
      {LANGUAGES.map((language) => (
        <Link
          key={language}
          href={`/${language}${path}`}
          lang={language}
          aria-current={language === currentLanguage ? "true" : undefined}
          className="grid h-7 place-items-center rounded-field font-medium text-nav hover:text-ink aria-[current]:bg-white aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:shadow-raised max-sheet:h-10 max-sheet:text-body forced-colors:aria-[current]:outline-2 forced-colors:aria-[current]:-outline-offset-2 forced-colors:aria-[current]:outline-[Highlight]"
        >
          {LANGUAGE_NAMES[language]}
        </Link>
      ))}
    </nav>
  );
}
