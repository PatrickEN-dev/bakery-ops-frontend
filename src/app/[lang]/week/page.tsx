import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { WeekScreen } from "@/features/week/week-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/week">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.week };
}

export default async function WeekPage({ params }: PageProps<"/[lang]/week">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.week}>
      <WeekScreen />
    </Screen>
  );
}
