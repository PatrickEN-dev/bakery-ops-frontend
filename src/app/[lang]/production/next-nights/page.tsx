import type { Metadata } from "next";
import { NightTabs } from "@/components/night-tabs";
import { Screen } from "@/components/screen";
import { NextNightsScreen } from "@/features/next-nights/next-nights-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/production/next-nights">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.nextNights };
}

export default async function NextNightsPage({ params }: PageProps<"/[lang]/production/next-nights">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.production}>
      <NightTabs current="/production/next-nights" />
      <NextNightsScreen />
    </Screen>
  );
}
