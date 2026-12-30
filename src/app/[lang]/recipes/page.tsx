import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { RecipesScreen } from "@/features/recipes/recipes-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/recipes">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.recipes };
}

export default async function RecipesPage({ params }: PageProps<"/[lang]/recipes">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.recipes}>
      <RecipesScreen />
    </Screen>
  );
}
