"use client";

import Link from "next/link";
import { useLocalization } from "@/i18n/localization-provider";

export default function NotFound() {
  const { language, messages } = useLocalization();
  return (
    <main className="px-4 py-6 sheet:px-8">
      <h1 className="text-title-compact font-bold sheet:text-title">{messages.notFound.title}</h1>
      <Link href={`/${language}`} className="mt-3 inline-block underline hover:decoration-2">
        {messages.notFound.back}
      </Link>
    </main>
  );
}
