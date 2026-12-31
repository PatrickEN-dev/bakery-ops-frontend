import { buttonStyles } from "@/components/button";
import { cn } from "@/components/cn";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import type { IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";

type NightLinkProps = { productionDate: IsoDate; className?: string };

export function NightLink({ productionDate, className }: NightLinkProps) {
  const { language, messages, format } = useLocalization();
  return (
    <GuardedLink
      href={`/${language}/production/past-nights?item=${productionDate}`}
      className={cn(buttonStyles.link, "self-start text-small text-soft", className)}
    >
      {messages.nightScores.seeNight(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate))}
    </GuardedLink>
  );
}
