import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { PastNightsScreen } from "@/features/past-nights/past-nights-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/production/past-nights">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.pastNights };
}

export default async function PastNightsPage({ params }: PageProps<"/[lang]/production/past-nights">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.pastNights}>
      <PastNightsScreen />
    </Screen>
  );
}
