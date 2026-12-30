import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { BreadsScreen } from "@/features/breads/breads-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/breads">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.breads };
}

export default async function BreadsPage({ params }: PageProps<"/[lang]/breads">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.breads}>
      <BreadsScreen />
    </Screen>
  );
}
