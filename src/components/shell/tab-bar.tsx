"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { buttonStyles } from "../button";
import { LanguageSwitch } from "./language-switch";
import { RestoreDemo } from "./restore-demo";
import { useScreens } from "./screens";
import { SOURCE_CODE_URL } from "./source-code";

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
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white px-1 pt-1 pb-1 sheet:hidden"
    >
      {tabs.map(({ path, title, icon: Icon, isCurrent }) => (
        <Link key={path} href={`/${language}${path}`} aria-current={isCurrent ? "page" : undefined} className={tab}>
          <Icon aria-hidden="true" className="size-5.5 stroke-[1.75] [[aria-current]>&]:stroke-2" />
          {title}
        </Link>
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
              <Link
                key={path}
                href={`/${language}${path}`}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => setIsMenuOpen(false)}
                className={row}
              >
                <Icon aria-hidden="true" className="size-5.5 stroke-[1.75]" />
                {title}
              </Link>
            ))}
            <div className="mt-1 grid gap-2 border-t border-line-soft px-5 pt-3">
              <LanguageSwitch className="grid-cols-2" />
              <p className="pt-1 text-note text-soft">{shell.notice}</p>
              <div className="flex flex-wrap items-center justify-between gap-x-6">
                <RestoreDemo />
                <a href={SOURCE_CODE_URL} className={buttonStyles.link}>
                  {shell.sourceCode}
                </a>
              </div>
              <Dialog.Close className="mt-1 h-11 rounded-control border border-field font-semibold">
                {shell.close}
              </Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}
