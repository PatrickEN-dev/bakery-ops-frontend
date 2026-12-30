import { useLocalization } from "@/i18n/localization-provider";
import { buttonStyles } from "./button";
import { GuardedLink } from "./side-panel/guarded-link";

export function SpreadsheetLink({ children }: { children: string }) {
  const { language } = useLocalization();
  return (
    <GuardedLink href={`/${language}/spreadsheets`} className={`${buttonStyles.link} mx-1 text-soft sheet:mx-0`}>
      {children}
    </GuardedLink>
  );
}
