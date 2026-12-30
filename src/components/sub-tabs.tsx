"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { productionRunQuery } from "@/api/queries";
import { useLocalization } from "@/i18n/localization-provider";
import { GuardedLink } from "./side-panel/guarded-link";

const SECTIONS = {
  orders: { night: "/orders", other: "/orders/special-orders", otherName: "specialOrders" },
  production: { night: "/production", other: "/production/next-nights", otherName: "nextNights" },
} as const;

type SubTabsProps = { section: keyof typeof SECTIONS; current: "night" | "other" };

export function SubTabs({ section, current }: SubTabsProps) {
  const { language, messages, format } = useLocalization();
  const { data: run } = useSuspenseQuery(productionRunQuery);
  const { night, other, otherName } = SECTIONS[section];
  const tabs = [
    { id: "night", path: night, name: messages.nightOf(format.weekdayInSentence(run.productionDate)) },
    { id: "other", path: other, name: messages.screens[otherName] },
  ] as const;
  return (
    <nav aria-label={messages.screens[section]} className="mt-2 mb-4 flex gap-6 border-b border-line px-1 sheet:px-0">
      {tabs.map(({ id, path, name }) => (
        <GuardedLink
          key={id}
          href={`/${language}${path}`}
          aria-current={id === current ? "page" : undefined}
          className="-mb-px flex min-h-11 items-center border-b-2 border-transparent font-medium text-soft -outline-offset-2 hover:text-ink aria-[current]:border-accent aria-[current]:font-semibold aria-[current]:text-ink forced-colors:aria-[current]:border-[Highlight]"
        >
          {name}
        </GuardedLink>
      ))}
    </nav>
  );
}
