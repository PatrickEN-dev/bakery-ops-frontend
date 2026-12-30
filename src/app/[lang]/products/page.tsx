import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { ProductsScreen } from "@/features/products/products-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/products">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.products };
}

export default async function ProductsPage({ params }: PageProps<"/[lang]/products">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.products}>
      <ProductsScreen />
    </Screen>
  );
}
