"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { productionRunQuery } from "@/api/queries";
import { useLocalization } from "@/i18n/localization-provider";
import { GuardedLink } from "./side-panel/guarded-link";

const SECTIONS = {
  orders: [
    { id: "night", path: "/orders" },
    { id: "specialOrders", path: "/orders/special-orders" },
    { id: "leftovers", path: "/orders/leftovers" },
  ],
  production: [
    { id: "night", path: "/production" },
    { id: "oven", path: "/production/oven" },
    { id: "nextNights", path: "/production/next-nights" },
  ],
} as const;

type SubTabsProps<Section extends keyof typeof SECTIONS> = {
  section: Section;
  current: (typeof SECTIONS)[Section][number]["id"];
};

export function SubTabs<Section extends keyof typeof SECTIONS>({ section, current }: SubTabsProps<Section>) {
  const { language, messages, format } = useLocalization();
  const { data: run } = useSuspenseQuery(productionRunQuery);
  return (
    <nav
      aria-label={messages.screens[section]}
      className="mt-2 mb-4 flex gap-4 border-b border-line px-1 sheet:gap-6 sheet:px-0 print:hidden"
    >
      {SECTIONS[section].map(({ id, path }) => (
        <GuardedLink
          key={id}
          href={`/${language}${path}`}
          aria-current={id === current ? "page" : undefined}
          className="-mb-px flex min-h-11 items-center border-b-2 border-transparent font-medium text-soft -outline-offset-2 hover:text-ink aria-[current]:border-accent aria-[current]:font-semibold aria-[current]:text-ink forced-colors:aria-[current]:border-[Highlight]"
        >
          {id === "night" ? messages.nightOf(format.weekdayInSentence(run.productionDate)) : messages.screens[id]}
        </GuardedLink>
      ))}
    </nav>
  );
}
