"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { GuardedLink } from "../side-panel/guarded-link";
import { AboutDemo } from "./about-demo";
import { LanguageSwitch } from "./language-switch";
import { useScreens } from "./screens";

const tab =
  "flex h-13 flex-auto flex-col items-center justify-center gap-[3px] rounded-control px-[5px] text-[min(0.75rem,3.75vw)] leading-3.5 font-medium text-soft -outline-offset-2 active:bg-tint aria-[current]:font-semibold aria-[current]:text-accent forced-colors:aria-[current]:outline-2 forced-colors:aria-[current]:-outline-offset-2 forced-colors:aria-[current]:outline-[Highlight]";
const row = "flex min-h-13 w-full items-center gap-3 px-5 font-medium -outline-offset-2 active:bg-tint";

export function TabBar() {
  const { language, messages } = useLocalization();
  const { shell } = messages;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const screens = useScreens();
  const tabs = screens.filter(({ isTab }) => isTab);
  const others = screens.filter(({ isTab }) => !isTab);
  return (
    <nav
      aria-label={shell.mainNavigation}
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-transparent bg-white px-1 pt-1 pb-1 shadow-bar sheet:hidden print:hidden"
    >
      {tabs.map(({ path, title, icon: Icon, isCurrent }) => (
        <GuardedLink
          key={path}
          href={`/${language}${path}`}
          aria-current={isCurrent ? "page" : undefined}
          className={tab}
        >
          <Icon
            aria-hidden="true"
            className="size-5.5 stroke-[1.75] [[aria-current]>&]:fill-honey [[aria-current]>&]:stroke-2"
          />
          {title}
        </GuardedLink>
      ))}
      <Dialog.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <Dialog.Trigger aria-current={others.some(({ isCurrent }) => isCurrent) || undefined} className={tab}>
          <Ellipsis aria-hidden="true" className="size-5.5" />
          {shell.more}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-ink/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup className="fixed inset-x-0 bottom-0 z-40 max-h-dvh overflow-y-auto rounded-t-sheet bg-white pt-3 pb-4 shadow-dialog transition-transform duration-200 data-ending-style:translate-y-full data-starting-style:translate-y-full">
            <Dialog.Title className="px-5 pb-1 text-section font-semibold">{shell.more}</Dialog.Title>
            {others.map(({ path, title, icon: Icon, isCurrent }) => (
              <GuardedLink
                key={path}
                href={`/${language}${path}`}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => setIsMenuOpen(false)}
                className={row}
              >
                <Icon aria-hidden="true" className="size-5.5 stroke-[1.75]" />
                {title}
              </GuardedLink>
            ))}
            <div className="mt-1 border-t border-line-soft pt-1 text-soft">
              <LanguageSwitch className={row} onClick={() => setIsMenuOpen(false)} />
              <AboutDemo className={row} />
            </div>
            <div className="px-5 pt-2">
              <Dialog.Close className="h-11 w-full rounded-control border border-field font-semibold">
                {shell.close}
              </Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}
