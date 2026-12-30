"use client";

import { useLocalization } from "@/i18n/localization-provider";
import { BrandSymbol } from "../brand-symbol";
import { GuardedLink } from "../side-panel/guarded-link";
import { AboutDemo } from "./about-demo";
import { LanguageSwitch } from "./language-switch";
import { useScreens } from "./screens";

export function Sidebar() {
  const { language, messages } = useLocalization();
  const { shell } = messages;
  return (
    <header className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-side px-1.5 py-4 sheet:flex wide:px-3 wide:pt-6">
      <GuardedLink
        href={`/${language}`}
        aria-label={shell.home}
        className="mb-3 w-max self-center rounded-control px-2.5 py-1 wide:mb-6 wide:self-start"
      >
        <BrandSymbol className="size-7 fill-ink forced-colors:fill-[CanvasText]" />
      </GuardedLink>
      <nav aria-label={shell.mainNavigation} className="grid gap-0.5">
        {useScreens().map(({ path, title, icon: Icon, isCurrent }) => (
          <GuardedLink
            key={path}
            href={`/${language}${path}`}
            aria-current={isCurrent ? "page" : undefined}
            className="group flex h-13.5 flex-col items-center justify-center gap-[3px] rounded-control text-tab font-medium text-nav -outline-offset-2 transition-colors hover:bg-side-hover hover:text-ink aria-[current]:bg-white aria-[current]:font-semibold aria-[current]:text-ink wide:h-10 wide:flex-row wide:justify-start wide:gap-3 wide:px-2.5 wide:text-body forced-colors:aria-[current]:outline-2 forced-colors:aria-[current]:-outline-offset-2 forced-colors:aria-[current]:outline-[Highlight]"
          >
            <Icon aria-hidden="true" className="size-4.5 stroke-[1.75] group-aria-[current]:text-accent" />
            {title}
          </GuardedLink>
        ))}
      </nav>
      <div className="mt-auto grid justify-items-center gap-1 pt-6 text-center max-wide:-mx-1.5 text-tab text-soft wide:justify-items-start wide:px-2.5 wide:text-left wide:text-note">
        <AboutDemo className="text-inherit wide:text-left" />
        <LanguageSwitch className="max-wide:flex-col max-wide:items-center" />
      </div>
    </header>
  );
}
