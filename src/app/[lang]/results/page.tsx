import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { ResultsScreen } from "@/features/results/results-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/results">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.results };
}

export default async function ResultsPage({ params }: PageProps<"/[lang]/results">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.results}>
      <ResultsScreen />
    </Screen>
  );
}
