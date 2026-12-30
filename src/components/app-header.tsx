"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LANGUAGE_NAMES } from "@/i18n/languages";
import { useLocalization } from "@/i18n/localization-provider";
import { BrandSymbol } from "./brand-symbol";

const SCREENS = [
  { path: "", name: "nextBake" },
  { path: "/week", name: "week" },
  { path: "/inventory", name: "inventory" },
  { path: "/recipes", name: "recipes" },
  { path: "/day-close", name: "dayClose" },
  { path: "/losses", name: "losses" },
] as const;

export function AppHeader() {
  const { language, messages } = useLocalization();
  const currentPath = usePathname().slice(`/${language}`.length);
  const otherLanguage = language === "en" ? "pt-BR" : "en";
  const screen = SCREENS.find(({ path }) => path === currentPath);
  return (
    <header className="flex flex-wrap items-center bg-floor px-4 sheet:h-14 sheet:flex-nowrap sheet:px-8">
      <Link href={`/${language}`} aria-label={messages.shell.home} className="my-2 mr-auto sheet:mr-8">
        <BrandSymbol className="size-7 fill-ink" />
      </Link>
      <nav
        aria-label={messages.shell.mainNavigation}
        className="order-2 flex w-full justify-between max-[399px]:font-stretch-75% sheet:order-none sheet:w-auto sheet:gap-6"
      >
        {SCREENS.map(({ path, name }) => (
          <Link
            key={name}
            href={`/${language}${path}`}
            aria-current={path === currentPath ? "page" : undefined}
            className="py-2.5 font-medium whitespace-nowrap text-ink-soft font-stretch-80% hover:text-ink hover:underline aria-[current]:text-ink aria-[current]:shadow-[inset_0_-3px] sheet:py-[18px] sheet:font-stretch-100%"
          >
            {messages.screens[name]}
          </Link>
        ))}
      </nav>
      <Link
        href={`/${otherLanguage}${screen?.path ?? ""}`}
        lang={otherLanguage}
        className="py-3 font-medium text-ink-soft hover:text-ink hover:underline sheet:ml-auto"
      >
        {LANGUAGE_NAMES[otherLanguage]}
      </Link>
    </header>
  );
}
