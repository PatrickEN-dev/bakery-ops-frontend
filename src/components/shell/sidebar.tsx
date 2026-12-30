"use client";

import Link from "next/link";
import { useLocalization } from "@/i18n/localization-provider";
import { buttonStyles } from "../button";
import { BrandSymbol } from "../brand-symbol";
import { LanguageSwitch } from "./language-switch";
import { RestoreDemo } from "./restore-demo";
import { useScreens } from "./screens";
import { SOURCE_CODE_URL } from "./source-code";

export function Sidebar() {
  const { language, messages } = useLocalization();
  const { shell } = messages;
  return (
    <header className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-side px-1.5 py-4 sheet:flex wide:px-3 wide:pt-5">
      <Link
        href={`/${language}`}
        aria-label={shell.home}
        className="mb-3 w-max self-center rounded-control px-2.5 py-1 wide:mb-5 wide:self-start"
      >
        <BrandSymbol className="size-7 fill-ink forced-colors:fill-[CanvasText]" />
      </Link>
      <nav aria-label={shell.mainNavigation} className="grid gap-0.5">
        {useScreens().map(({ path, title, icon: Icon, isCurrent }) => (
          <Link
            key={path}
            href={`/${language}${path}`}
            aria-current={isCurrent ? "page" : undefined}
            className="group flex h-13 flex-col items-center justify-center gap-[3px] rounded-control text-tab font-medium text-nav -outline-offset-2 transition-colors hover:bg-side-hover hover:text-ink aria-[current]:bg-white aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:shadow-raised wide:h-9 wide:flex-row wide:justify-start wide:gap-2.5 wide:px-2.5 wide:text-body forced-colors:aria-[current]:outline-2 forced-colors:aria-[current]:-outline-offset-2 forced-colors:aria-[current]:outline-[Highlight]"
          >
            <Icon aria-hidden="true" className="size-4.5 stroke-[1.75] group-aria-[current]:text-accent" />
            {title}
          </Link>
        ))}
      </nav>
      <div className="mt-auto grid grid-cols-1 justify-items-center gap-1 px-0.5 pt-6 text-center text-tab text-soft wide:justify-items-start wide:px-2.5 wide:text-left wide:text-note">
        <p className="hidden wide:block">{shell.notice}</p>
        <RestoreDemo className="text-inherit whitespace-normal" />
        <a href={SOURCE_CODE_URL} className={`${buttonStyles.link} text-inherit`}>
          {shell.sourceCode}
        </a>
        <LanguageSwitch className="mt-1 w-full wide:mt-2" />
      </div>
    </header>
  );
}
