import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { ChartsScreen } from "@/features/charts/charts-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/charts">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.charts };
}

export default async function ChartsPage({ params }: PageProps<"/[lang]/charts">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.charts}>
      <ChartsScreen />
    </Screen>
  );
}
