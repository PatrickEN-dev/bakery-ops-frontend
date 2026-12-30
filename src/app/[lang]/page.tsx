import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { NextBakeScreen } from "@/features/next-bake/next-bake-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { messages } = localizationFor((await params).lang);
  return { title: { absolute: `${messages.nextBake.title} | ${messages.bakeryName}` } };
}

export default async function NextBakePage({ params }: PageProps<"/[lang]">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.nextBake.title}>
      <NextBakeScreen />
    </Screen>
  );
}
