"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { productionRunQuery } from "@/api/queries";
import { useLocalization } from "@/i18n/localization-provider";
import { GuardedLink } from "./side-panel/guarded-link";

export function NightTabs({ current }: { current: "/production" | "/production/next-nights" }) {
  const { language, messages, format } = useLocalization();
  const { data: run } = useSuspenseQuery(productionRunQuery);
  const tabs = [
    { path: "/production", name: messages.nightOf(format.weekdayInSentence(run.productionDate)) },
    { path: "/production/next-nights", name: messages.screens.nextNights },
  ] as const;
  return (
    <nav aria-label={messages.production.views} className="mt-2 mb-4 flex gap-6 border-b border-line px-1 sheet:px-0">
      {tabs.map(({ path, name }) => (
        <GuardedLink
          key={path}
          href={`/${language}${path}`}
          aria-current={path === current ? "page" : undefined}
          className="-mb-px flex min-h-11 items-center border-b-2 border-transparent font-medium text-soft -outline-offset-2 hover:text-ink aria-[current]:border-accent aria-[current]:font-semibold aria-[current]:text-ink forced-colors:aria-[current]:border-[Highlight]"
        >
          {name}
        </GuardedLink>
      ))}
    </nav>
  );
}
