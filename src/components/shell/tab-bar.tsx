"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { cn } from "../cn";
import { GuardedLink } from "../side-panel/guarded-link";
import { AboutDemo } from "./about-demo";
import { LanguageSwitch } from "./language-switch";
import { useScreens } from "./screens";

const fade =
  "pointer-events-none fixed inset-x-0 bottom-0 z-4 h-[calc(var(--spacing-tab-bar-room)/2)] bg-linear-to-t from-page from-[0.75rem] to-page/0 sheet:hidden print:hidden forced-colors:hidden";
const bar =
  "@container fixed inset-x-3 bottom-3 z-20 mx-auto flex h-tab-bar max-w-108 rounded-full bg-white/95 py-1 shadow-floating backdrop-blur-lg backdrop-saturate-150 sheet:hidden print:hidden forced-colors:border";
const tab = cn(
  "relative isolate flex min-w-[min(2.75rem,100%/6)] flex-auto items-center justify-center text-nav outline-none",
  "transition-colors first:pl-1 last:pr-1 hover:text-ink aria-[current]:text-accent",
  "before:absolute before:inset-0 before:-z-1 before:rounded-full before:transition-colors first:before:left-1 last:before:right-1",
  "aria-[current]:before:bg-honey focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-accent",
  "forced-colors:aria-[current]:before:border-2 forced-colors:focus-visible:before:outline-offset-1",
);
const tabIcon = "size-[min(1.375rem,8cqw)] shrink-0 stroke-[1.75]";
const row = "flex min-h-13 w-full items-center gap-3 px-5 font-medium -outline-offset-2 active:bg-tint";

function TabName({ children }: { children: string }) {
  return (
    <span className="grid grid-cols-[0fr] text-note font-semibold whitespace-nowrap opacity-0 transition-[grid-template-columns,opacity] duration-200 ease-out @min-[20.5rem]:in-aria-[current]:grid-cols-[1fr] @min-[20.5rem]:in-aria-[current]:opacity-100">
      <span className="min-w-0 overflow-hidden indent-1.5">{children}</span>
    </span>
  );
}

export function TabBar() {
  const { language, messages } = useLocalization();
  const { shell } = messages;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const screens = useScreens();
  const tabs = screens.filter(({ isDaily }) => isDaily);
  const others = screens.filter(({ isDaily }) => !isDaily);
  return (
    <>
      <div aria-hidden="true" className={fade} />
      <nav aria-label={shell.mainNavigation} className={bar}>
        {tabs.map(({ path, title, icon: Icon, isCurrent }) => (
          <GuardedLink
            key={path}
            href={`/${language}${path}`}
            aria-current={isCurrent ? "page" : undefined}
            className={tab}
          >
            <Icon aria-hidden="true" className={tabIcon} />
            <TabName>{title}</TabName>
          </GuardedLink>
        ))}
        <Dialog.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <Dialog.Trigger aria-current={others.some(({ isCurrent }) => isCurrent) || undefined} className={tab}>
            <Ellipsis aria-hidden="true" className={tabIcon} />
            <TabName>{shell.more}</TabName>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-40 bg-ink/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
            <Dialog.Popup className="fixed inset-x-3 bottom-3 z-40 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-108 overflow-y-auto rounded-floating bg-white pt-4 pb-3 shadow-dialog transition-[translate,opacity] duration-200 data-ending-style:translate-y-8 data-ending-style:opacity-0 data-starting-style:translate-y-8 data-starting-style:opacity-0">
              <Dialog.Title className="px-5 pb-1 text-section font-semibold">{shell.more}</Dialog.Title>
              {others.map(({ path, title, icon: Icon, isCurrent }) => (
                <GuardedLink
                  key={path}
                  href={`/${language}${path}`}
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => setIsMenuOpen(false)}
                  className={cn(row, "aria-[current]:text-accent")}
                >
                  <Icon aria-hidden="true" className="size-5.5 stroke-[1.75]" />
                  {title}
                </GuardedLink>
              ))}
              <div className="mt-1 border-t border-line-soft pt-1 text-soft">
                <LanguageSwitch className={row} onClick={() => setIsMenuOpen(false)} />
                <AboutDemo className={row} />
              </div>
              <div className="px-3 pt-2">
                <Dialog.Close className="h-12 w-full rounded-full border border-field font-semibold">
                  {shell.close}
                </Dialog.Close>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </>
  );
}
