import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { HomeScreen } from "@/features/home/home-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { messages } = localizationFor((await params).lang);
  return { title: { absolute: `${messages.screens.home} | ${messages.bakeryName}` } };
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.home} hidesTitle>
      <HomeScreen />
    </Screen>
  );
}
