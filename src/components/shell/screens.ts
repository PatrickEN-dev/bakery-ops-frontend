import { ChartColumn, ClipboardList, FileSpreadsheet, House, Package, Tag } from "lucide-react";
import { usePathname } from "next/navigation";
import { useLocalization } from "@/i18n/localization-provider";
import { CroissantIcon } from "./croissant-icon";

const SCREENS = [
  { path: "", name: "home", icon: House, isTab: true, isDaily: true },
  { path: "/orders", name: "orders", icon: ClipboardList, isTab: true, isDaily: true },
  { path: "/production", name: "production", icon: CroissantIcon, isTab: true, isDaily: true },
  { path: "/inventory", name: "inventory", icon: Package, isTab: true, isDaily: true },
  { path: "/results", name: "results", icon: ChartColumn, isTab: false, isDaily: true },
  { path: "/products", name: "products", icon: Tag, isTab: false, isDaily: false },
  { path: "/spreadsheets", name: "spreadsheets", icon: FileSpreadsheet, isTab: false, isDaily: false },
] as const;
const SUB_PAGES = [
  "/orders/special-orders",
  "/orders/leftovers",
  "/production/oven",
  "/production/next-nights",
  "/production/delivery-notes",
  "/production/past-nights",
] as const;

export function useScreens() {
  const { messages } = useLocalization();
  const currentPath = useCurrentPath();
  return SCREENS.map(({ name, path, ...screen }) => ({
    ...screen,
    path,
    title: messages.screens[name],
    isCurrent: path === currentPath || (path !== "" && currentPath.startsWith(`${path}/`)),
  }));
}

export function useKnownPath() {
  const currentPath = useCurrentPath();
  return [...SCREENS.map(({ path }) => path), ...SUB_PAGES].find((path) => path === currentPath) ?? "";
}

function useCurrentPath(): string {
  const { language } = useLocalization();
  const path = usePathname();
  const home = `/${language}`;
  return path === home || path.startsWith(`${home}/`) ? path.slice(home.length) : path;
}
