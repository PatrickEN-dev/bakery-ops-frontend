"use client";

import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { useLocalization } from "@/i18n/localization-provider";

export function PastNightsLink() {
  const { language, messages } = useLocalization();
  return (
    <GuardedLink
      href={`/${language}/production/past-nights`}
      className={`${buttonStyles.link} mt-2 px-1 sheet:px-0 print:hidden`}
    >
      {messages.screens.pastNights}
    </GuardedLink>
  );
}
