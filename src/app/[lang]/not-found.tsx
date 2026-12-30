"use client";

import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { screenFrame } from "@/components/screen";
import { ScreenTitle } from "@/components/screen-title";
import { useLocalization } from "@/i18n/localization-provider";

export default function NotFound() {
  const { language, messages } = useLocalization();
  return (
    <main className={screenFrame}>
      <ScreenTitle>{messages.notFound.title}</ScreenTitle>
      <Link href={`/${language}`} className={`${buttonStyles.link} mt-2 px-4 sheet:px-0`}>
        {messages.notFound.back}
      </Link>
    </main>
  );
}
