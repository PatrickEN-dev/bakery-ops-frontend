import {
  CalendarDays,
  ClipboardCheck,
  NotebookText,
  Package,
  TrendingDown,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useLocalization } from "@/i18n/localization-provider";
import { CroissantIcon } from "./croissant-icon";

const SCREENS = [
  { path: "", name: "nextBake", icon: CroissantIcon, isTab: true },
  { path: "/week", name: "week", icon: CalendarDays, isTab: true },
  { path: "/inventory", name: "inventory", icon: Package, isTab: true },
  { path: "/recipes", name: "recipes", icon: NotebookText, isTab: false },
  { path: "/day-close", name: "dayClose", icon: ClipboardCheck, isTab: true },
  { path: "/losses", name: "losses", icon: TrendingDown, isTab: false },
] as const;

export function useScreens() {
  const { language, messages } = useLocalization();
  const currentPath = usePathname().slice(`/${language}`.length);
  return SCREENS.map(({ path, name, icon, isTab }) => ({
    path,
    icon,
    isTab,
    title: messages.screens[name],
    isCurrent: path === currentPath,
  }));
}
