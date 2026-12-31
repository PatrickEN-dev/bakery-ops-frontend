"use client";

import { GuardedLink } from "@/components/side-panel/guarded-link";
import { useLocalization } from "@/i18n/localization-provider";

export function DeliveryNotesScreen() {
  const { language, messages } = useLocalization();
  return (
    <GuardedLink href={`/${language}/production`} className="inline-flex min-h-11 items-center px-1 sheet:px-0">
      {messages.shopFloor.routes.back}
    </GuardedLink>
  );
}
