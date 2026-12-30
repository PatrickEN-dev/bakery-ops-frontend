import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { LossesScreen } from "@/features/losses/losses-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/losses">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.losses };
}

export default async function LossesPage({ params }: PageProps<"/[lang]/losses">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.losses}>
      <LossesScreen />
    </Screen>
  );
}
