import { buttonStyles } from "@/components/button";
import { Panel } from "@/components/panel";
import { Path, type PathPart } from "@/components/path";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { useLocalization } from "@/i18n/localization-provider";
import { ReopenButton } from "./reopen-button";

type ClosedNightProps = { parts: PathPart[]; isReopening: boolean; onReopen: () => void };

export function ClosedNight({ parts, isReopening, onReopen }: ClosedNightProps) {
  const { language, messages } = useLocalization();
  const text = messages.production;
  return (
    <>
      <Panel className="p-4 sheet:p-6">
        <Path label={text.path} parts={parts} />
      </Panel>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 px-1 sheet:px-0">
        <ReopenButton isReopening={isReopening} onReopen={onReopen} />
        <GuardedLink href={`/${language}/production/delivery-notes`} className={buttonStyles.link}>
          {messages.shopFloor.routes.notes}
        </GuardedLink>
        <GuardedLink href={`/${language}/results?topic=losses`} className={buttonStyles.link}>
          {text.unsoldGoesToResults}
        </GuardedLink>
      </div>
    </>
  );
}
