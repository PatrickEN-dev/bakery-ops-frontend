import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { SpreadsheetsScreen } from "@/features/spreadsheets/spreadsheets-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/spreadsheets">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.spreadsheets };
}

export default async function SpreadsheetsPage({ params }: PageProps<"/[lang]/spreadsheets">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.spreadsheets}>
      <SpreadsheetsScreen />
    </Screen>
  );
}
