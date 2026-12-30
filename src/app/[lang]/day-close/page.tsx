import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { DayCloseScreen } from "@/features/day-close/day-close-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/day-close">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.dayClose };
}

export default async function DayClosePage({ params }: PageProps<"/[lang]/day-close">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.dayClose}>
      <DayCloseScreen />
    </Screen>
  );
}
