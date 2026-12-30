import { useLocalization } from "@/i18n/localization-provider";
import { buttonStyles } from "./button";
import { GuardedLink } from "./side-panel/guarded-link";

type SpreadsheetLinkProps = { leadsToDownload?: boolean; children: string };

export function SpreadsheetLink({ leadsToDownload = false, children }: SpreadsheetLinkProps) {
  const { language } = useLocalization();
  return (
    <GuardedLink
      href={leadsToDownload ? `/${language}/spreadsheets#download` : `/${language}/spreadsheets`}
      className={`${buttonStyles.link} mx-1 text-soft sheet:mx-0`}
    >
      {children}
    </GuardedLink>
  );
}
