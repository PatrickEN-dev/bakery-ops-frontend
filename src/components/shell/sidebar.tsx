"use client";

import { useLocalization } from "@/i18n/localization-provider";
import { BrandSymbol } from "../brand-symbol";
import { cn } from "../cn";
import { GuardedLink } from "../side-panel/guarded-link";
import { AboutDemo } from "./about-demo";
import { LanguageSwitch } from "./language-switch";
import { useScreens } from "./screens";

const footLink = "min-h-8 hover:text-ink hover:underline hover:underline-offset-3";

export function Sidebar() {
  const { language, messages } = useLocalization();
  const { shell } = messages;
  const screens = useScreens();
  const firstOccasional = screens.find(({ isDaily }) => !isDaily);
  return (
    <header className="sticky top-0 hidden h-dvh flex-col overflow-y-auto px-1.5 py-4 sheet:flex wide:px-3 wide:pt-6 print:hidden">
      <GuardedLink
        href={`/${language}`}
        aria-label={shell.home}
        className="mb-3 flex w-max items-center gap-2.5 self-center rounded-control px-2.5 py-1 font-semibold wide:mb-5 wide:self-start"
      >
        <BrandSymbol className="size-7 fill-accent forced-colors:fill-[CanvasText]" />
        <span className="max-wide:hidden">{messages.bakeryName}</span>
      </GuardedLink>
      <nav
        aria-label={shell.mainNavigation}
        className="glides grid gap-0.5 [--chosen-fill:var(--color-honey)] [--chosen-shadow:none]"
      >
        {screens.map((screen) => {
          const { path, title, icon: Icon, isCurrent } = screen;
          return (
            <GuardedLink
              key={path}
              href={`/${language}${path}`}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "group flex min-h-13.5 flex-col items-center justify-center gap-[3px] rounded-control px-0.5 py-1.5 text-center text-tab font-medium text-nav -outline-offset-2 transition-colors hover:text-ink not-aria-[current]:hover:bg-side-hover aria-[current]:font-semibold aria-[current]:text-accent wide:h-10 wide:min-h-0 wide:flex-row wide:justify-start wide:gap-3 wide:px-2.5 wide:text-left wide:text-body forced-colors:aria-[current]:outline-2 forced-colors:aria-[current]:-outline-offset-2 forced-colors:aria-[current]:outline-[Highlight]",
                screen === firstOccasional &&
                  "relative mt-4 before:absolute before:inset-x-2.5 before:-top-2.25 before:border-t before:border-line",
              )}
            >
              <Icon
                aria-hidden="true"
                className="size-4.5 shrink-0 stroke-[1.75] forced-colors:group-aria-[current]:text-[LinkText]"
              />
              {title}
            </GuardedLink>
          );
        })}
      </nav>
      <div className="mt-auto grid justify-items-center pt-6 text-center text-tab text-soft wide:justify-items-start wide:px-2.5 wide:text-left wide:text-note">
        <AboutDemo className={footLink} />
        <LanguageSwitch className={footLink} />
      </div>
    </header>
  );
}
