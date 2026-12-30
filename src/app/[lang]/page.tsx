import type { Metadata } from "next";
import { BrowserOnly } from "@/components/browser-only";
import { NextBakeScreen } from "@/features/next-bake/next-bake-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { messages } = localizationFor((await params).lang);
  return { title: { absolute: `${messages.nextBake.title} | ${messages.bakeryName}` } };
}

export default async function NextBakePage({ params }: PageProps<"/[lang]">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <main className="@container flex flex-col sheet:grid sheet:content-start sheet:grid-cols-[var(--spacing-plane)_1fr]">
      <h1 className="bg-yolk px-4 pt-4 text-title-compact font-bold sheet:px-8 sheet:pt-6 sheet:text-title">
        {messages.nextBake.title}
      </h1>
      <BrowserOnly>
        <NextBakeScreen />
      </BrowserOnly>
    </main>
  );
}
